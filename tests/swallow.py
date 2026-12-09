# Flags comments that swallow code: a '//' comment whose text runs straight into code-looking characters (e.g. "20%snap();").
import re,sys
s=open(sys.argv[1]).read();i=s.rindex('<script>')+8;j=s.rindex('</script>');bad=0
for n,l in enumerate(s[i:j].split('\n')):
    m=re.search(r'(?<![:"\'\\])//(?!/)(.*)$',l)
    if m and re.search(r'[a-z0-9%)\]]([A-Za-z_$][\w$.]*\(|[;{}]\s*\S)',m.group(1)) and re.search(r'\w\(.*\);',m.group(1)):
        print('line',n+1,':',m.group(1)[:110]);bad+=1
print('suspicious comments:',bad)
