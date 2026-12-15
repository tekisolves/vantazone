// CLOTH SIM for tools/cloth (0.42): drapes a garment over the body, offline, once.
// XPBD (Macklin 2016) with many tiny steps and one pass per step (Macklin et al., "Small Steps in Physics Simulation",
// 2019). Threads = distance constraints between neighbours, stiffness against folding = soft distance constraints across
// each pair of triangles. The body is a signed distance grid; cloth keeps off itself with a spatial hash.
#include <math.h>
#include <stdlib.h>
#include <string.h>
typedef struct { int nx, ny, nz; float o[3], h; const float *d; } Grid;
static float sd(const Grid *g, const float *p, float *n) {
  float x = (p[0] - g->o[0]) / g->h, y = (p[1] - g->o[1]) / g->h, z = (p[2] - g->o[2]) / g->h;
  if (x < 1 || y < 1 || z < 1 || x > g->nx - 2 || y > g->ny - 2 || z > g->nz - 2) return 1e3f;
  int i = x, j = y, k = z; float fx = x - i, fy = y - j, fz = z - k;
#define D(a,b,c) g->d[((i+a)*g->ny+(j+b))*g->nz+(k+c)]
  float c00 = D(0,0,0)*(1-fx)+D(1,0,0)*fx, c10 = D(0,1,0)*(1-fx)+D(1,1,0)*fx, c01 = D(0,0,1)*(1-fx)+D(1,0,1)*fx, c11 = D(0,1,1)*(1-fx)+D(1,1,1)*fx;
  float v = (c00*(1-fy)+c10*fy)*(1-fz)+(c01*(1-fy)+c11*fy)*fz;
  if (n) { n[0] = ((D(1,0,0)-D(0,0,0))*(1-fy)+(D(1,1,0)-D(0,1,0))*fy)*(1-fz)+((D(1,0,1)-D(0,0,1))*(1-fy)+(D(1,1,1)-D(0,1,1))*fy)*fz;
    n[1] = (c10-c00)*(1-fz)+(c11-c01)*fz; n[2] = (c01-c00)*(1-fy)+(c11-c10)*fy; float l = sqrtf(n[0]*n[0]+n[1]*n[1]+n[2]*n[2])+1e-9f; n[0]/=l; n[1]/=l; n[2]/=l; }
  return v; }
// x: positions (n*3, changed), w: 1 = free, 0 = pinned; e: pairs, L: rest lengths, c: compliance (one set for threads and folds)
void drape(int n, float *x, const float *w, int ne, const int *e, const float *L, const float *c, int nx, int ny, int nz, const float *o, float h, const float *d,
           float thick, float self, float friction, float gravity, int frames, int sub, float damp) {
  Grid g = { nx, ny, nz, { o[0], o[1], o[2] }, h, d }; float *v = calloc(n * 3, 4), *q = malloc(n * 12), dt = 1.f / 60 / sub, *org = malloc(n * 12); memcpy(org, x, n * 12);
  int H = 1 << 16, *head = malloc(H * 4), *next = malloc(n * 4), np = 0, cap = n * 24, *pr = malloc(cap * 8);
  for (int f = 0; f < frames; f++) {
    // pairs of points that are close now but weren't neighbours on the garment: they must not pass through each other
    float cs = self * 2.f; np = 0; memset(head, 255, H * 4);
#define HK(a,b,c) ((((a)*73856093) ^ ((b)*19349663) ^ ((c)*83492791)) & (H-1))
    for (int i = 0; i < n; i++) { int k = HK((int)floorf(x[i*3]/cs), (int)floorf(x[i*3+1]/cs), (int)floorf(x[i*3+2]/cs)); next[i] = head[k]; head[k] = i; }
    for (int i = 0; i < n; i++) { int a = floorf(x[i*3]/cs), b = floorf(x[i*3+1]/cs), cc = floorf(x[i*3+2]/cs);
      for (int u = -1; u < 2; u++) for (int s = -1; s < 2; s++) for (int t = -1; t < 2; t++) for (int j = head[HK(a+u,b+s,cc+t)]; j >= 0; j = next[j]) if (j > i && np < cap) {
        float dx = x[i*3]-x[j*3], dy = x[i*3+1]-x[j*3+1], dz = x[i*3+2]-x[j*3+2]; if (dx*dx+dy*dy+dz*dz > cs*cs) continue;
        dx = org[i*3]-org[j*3]; dy = org[i*3+1]-org[j*3+1]; dz = org[i*3+2]-org[j*3+2]; if (dx*dx+dy*dy+dz*dz < self*self*2.6f) continue; pr[np*2] = i; pr[np*2+1] = j; np++; } }
    for (int s = 0; s < sub; s++) {
      for (int i = 0; i < n; i++) for (int k = 0; k < 3; k++) { int a = i*3+k; q[a] = x[a]; if (w[i] > 0) { if (k == 1) v[a] -= gravity * dt; x[a] += v[a] * dt; } }
      for (int k = 0; k < ne; k++) { int a = e[k*2], b = e[k*2+1]; float W = w[a] + w[b]; if (W <= 0) continue; float dx = x[a*3]-x[b*3], dy = x[a*3+1]-x[b*3+1], dz = x[a*3+2]-x[b*3+2], l = sqrtf(dx*dx+dy*dy+dz*dz)+1e-9f;
        float u = -(l - L[k]) / (W + c[k] / (dt * dt)) / l; dx *= u; dy *= u; dz *= u;
        x[a*3] += dx*w[a]; x[a*3+1] += dy*w[a]; x[a*3+2] += dz*w[a]; x[b*3] -= dx*w[b]; x[b*3+1] -= dy*w[b]; x[b*3+2] -= dz*w[b]; }
      for (int k = 0; k < np; k++) { int a = pr[k*2], b = pr[k*2+1]; float dx = x[a*3]-x[b*3], dy = x[a*3+1]-x[b*3+1], dz = x[a*3+2]-x[b*3+2], l2 = dx*dx+dy*dy+dz*dz; if (l2 >= self*self || l2 < 1e-12f) continue;
        float W = w[a]+w[b]; if (W <= 0) continue; float l = sqrtf(l2), u = (self - l) / l / W * .6f; x[a*3] += dx*u*w[a]; x[a*3+1] += dy*u*w[a]; x[a*3+2] += dz*u*w[a]; x[b*3] -= dx*u*w[b]; x[b*3+1] -= dy*u*w[b]; x[b*3+2] -= dz*u*w[b]; }
      for (int i = 0; i < n; i++) { if (w[i] <= 0) continue; float nn[3], D0 = sd(&g, x + i*3, nn);
        if (D0 < thick) { float m = thick - D0; for (int k = 0; k < 3; k++) x[i*3+k] += nn[k]*m;
          float t[3], dn = 0; for (int k = 0; k < 3; k++) { t[k] = x[i*3+k]-q[i*3+k]; dn += t[k]*nn[k]; } float tl = 0; for (int k = 0; k < 3; k++) { t[k] -= dn*nn[k]; tl += t[k]*t[k]; } tl = sqrtf(tl)+1e-9f; float fr = fminf(1, friction*m/tl); for (int k = 0; k < 3; k++) x[i*3+k] -= t[k]*fr; } }
      float kd = 1 - damp * dt; for (int a = 0; a < n*3; a++) { v[a] = (x[a]-q[a]) / dt * kd; if (v[a] > 4) v[a] = 4; if (v[a] < -4) v[a] = -4; }
    } }
  free(v); free(q); free(org); free(head); free(next); free(pr); }
