@echo off
echo Deploying fixed upload-folder-to-r2 function...
npx supabase functions deploy upload-folder-to-r2
echo.
echo Done! Try uploading the file with spaces in the name again.
pause
