@echo off
echo === EV君 Twitter 自動投稿スケジューラ設定 ===
echo.

REM 朝9:00の投稿
schtasks /create /tn "EV-kun-Morning" /tr "node C:\Users\user\ev-kun-twitter\post.js slot morning" /sc daily /st 09:00 /f
echo [OK] 朝9:00の投稿を設定しました

REM 昼13:00の投稿
schtasks /create /tn "EV-kun-Noon" /tr "node C:\Users\user\ev-kun-twitter\post.js slot noon" /sc daily /st 13:00 /f
echo [OK] 昼13:00の投稿を設定しました

REM 夜21:00の投稿
schtasks /create /tn "EV-kun-Evening" /tr "node C:\Users\user\ev-kun-twitter\post.js slot evening" /sc daily /st 21:00 /f
echo [OK] 夜21:00の投稿を設定しました

echo.
echo === 設定完了 ===
echo 毎日 9:00 / 13:00 / 21:00 に自動投稿されます
echo.
echo 確認: schtasks /query /tn "EV-kun-Morning"
echo 削除: schtasks /delete /tn "EV-kun-Morning" /f
echo.
pause
