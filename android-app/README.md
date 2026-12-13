# RADIM – Právní aplikace pro Android

Nativní Android projekt (Java + SQLite) pro offline evidenci případů a incidentů.

## Obsah
- Dashboard Brown & Associates
- Evidence incidentů: datum/čas, místo, oznamovatel, podezřelý, svědci, zasahující osoba, kategorie, popis, úkony, důkazy a stav
- Detail incidentu a export záznamu do PDF
- Evidence případů a klientů
- Lokální SQLite databáze

## Zdrojový projekt
Archiv projektu je uložen v souboru `PravniAplikace-Android-Projekt.zip.base64` ve stejné složce. Po stažení jej převeď z Base64 na ZIP (např. PowerShell: `[IO.File]::WriteAllBytes('PravniAplikace-Android-Projekt.zip',[Convert]::FromBase64String((Get-Content .\PravniAplikace-Android-Projekt.zip.base64 -Raw)))`) a rozbal.

## Sestavení APK
Požadavky: JDK 17, Android Studio / Android SDK Platform 35 a Gradle 8.9+.
V Android Studiu otevři rozbalený projekt a spusť **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
Výstup: `app/build/outputs/apk/debug/app-debug.apk`.

Poznámka: toto je vývojová verze. Před reálným použitím doplnit autentizaci, šifrování databáze a bezpečné zálohování.