# RADIM – Právní aplikace pro Android

Nativní Android aplikace (Java + SQLite), která funguje offline.

## Funkce
- Dashboard právní agendy
- Evidence incidentů: datum/čas, místo, oznamovatel, podezřelá osoba, svědci, zasahující osoba, kategorie, popis, provedené úkony, důkazy a stav
- Detail incidentu a export záznamu do PDF přes systémový dialog Androidu
- Evidence klientských případů
- Lokální SQLite databáze

## Sestavení APK
Požadavky: JDK 17, Android Studio, Android SDK Platform 35.
1. Otevři složku `android-app` v Android Studiu.
2. Počkej na Gradle Sync.
3. Zvol **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
4. Výstup najdeš v `app/build/outputs/apk/debug/app-debug.apk`.

## Poznámky
Toto je první vývojová verze. Data se ukládají lokálně v telefonu. Před reálným použitím doplnit PIN/biometrické přihlášení, šifrování databáze a bezpečné zálohování.