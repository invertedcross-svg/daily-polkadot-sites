#!/bin/bash
# every glyph the app uses; 4 at a time
cd /home/user/clay
{ for q in 100 75 50 25 0; do s=$(python3 -c "print($q/100)"); for d in 0 1 2 3 4 5 6 7 8 9; do echo "$d $s .95 .36 .24 out/c$q-$d.pam 380"; done; done
  for d in 0 1 2 3 4 5 6 7 8 9; do echo "$d .3 .12 .36 .18 out/g-$d.pam 260"; done
  for q in 100 75 50 25 0; do s=$(python3 -c "print($q/100)"); echo "0 $s .95 .36 .24 out/c$q-0b.pam 380 4"; done; echo '0 .3 .12 .36 .18 out/g-0b.pam 260 4'
  echo '$ 1 .95 .36 .24 out/c-dollar.pam 260'; echo '$ 1 .12 .36 .18 out/g-dollar.pam 260'; echo '. 1 .12 .36 .18 out/g-dot.pam 260'
  echo '? .5 .95 .36 .24 out/c-ask.pam 380';
  echo 'm 1 .97 .71 .16 out/m.pam 420';
  for i in 1 2 3; do echo "f 1 1 1 1 out/f$i.pam 200 $i"; done; echo "b 1 1 1 1 out/b.pam 420"; } | xargs -P 4 -L 1 ./clay
