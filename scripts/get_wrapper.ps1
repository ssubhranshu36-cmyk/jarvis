$url = 'https://raw.githubusercontent.com/gradle/gradle/v8.7.0/gradle/wrapper/gradle-wrapper.jar'
curl.exe -L -o 'c:\Users\MSI PC\jarvis\JARVIS_Desktop\gradle\wrapper\gradle-wrapper.jar' $url
curl.exe -L -o 'c:\Users\MSI PC\jarvis\JARVIS_Android\gradle\wrapper\gradle-wrapper.jar' $url
Get-Item 'c:\Users\MSI PC\jarvis\JARVIS_Desktop\gradle\wrapper\gradle-wrapper.jar' | Select-Object FullName, Length
