; Saman - NSIS wizard customisation
;
; Two things about this file are not obvious.
;
; 1. Nothing that affects a page can live in customHeader. electron-builder
;    inserts assistedInstaller.nsh - which creates every MUI page - at line 39
;    of installer.nsi, and customHeader only at line 45. A colour or a finish
;    page string defined there is applied after the pages already exist and is
;    silently ignored. customWelcomePage is expanded first inside
;    assistedInstaller.nsh, so the page-time defines live there instead.
;
; 2. The wizard runs in English because electron-builder does not bundle a
;    Farsi language file (its bundled set has ar_SA but no fa), and an English
;    language file lays its controls out left-to-right. Persian text dropped
;    into an LTR control renders with its commas and full stops stranded at the
;    wrong end of each line, so every Persian string is wrapped in an RTL
;    embedding (U+202B ... U+202C) to get the bidi run ordered correctly.
;    The run then reads correctly - a sentence-final full stop sits at the
;    left, which is where an RTL line ends - but the block stays left
;    aligned. Forcing WS_EX_RIGHT|WS_EX_RTLREADING onto the two MUI static
;    controls from MUI_PAGE_CUSTOMFUNCTION_SHOW was tried and changed
;    nothing, so it is not carried here as dead code.

!macro customWelcomePage
  ; --- page-time defines: everything below must precede the first MUI page ---
  !ifdef MUI_BGCOLOR
    !undef MUI_BGCOLOR
  !endif
  !define MUI_BGCOLOR "0A0A0A"

  !ifdef MUI_TEXTCOLOR
    !undef MUI_TEXTCOLOR
  !endif
  !define MUI_TEXTCOLOR "F4F0E6"

  !ifndef MUI_FINISHPAGE_TITLE
    !define MUI_FINISHPAGE_TITLE "‫سامان نصب شد‬"
  !endif
  !ifndef MUI_FINISHPAGE_TEXT
    !define MUI_FINISHPAGE_TEXT "‫برنامه روی این دستگاه آماده است. کارها، عادت‌ها و یادداشت‌ها فقط روی همین رایانه ذخیره می‌شوند و جایی ارسال نمی‌شوند.‬"
  !endif
  !ifndef MUI_FINISHPAGE_RUN_TEXT
    !define MUI_FINISHPAGE_RUN_TEXT "‫اجرای سامان‬"
  !endif

  !ifndef MUI_WELCOMEPAGE_TITLE
    !define MUI_WELCOMEPAGE_TITLE "‫سامان — برنامه‌ریز فارسی‬"
  !endif
  !ifndef MUI_WELCOMEPAGE_TEXT
    !define MUI_WELCOMEPAGE_TEXT "‫برنامه‌ریز تقویم جلالی برای ویندوز: دفتر کارهای روزانه، تقویم رسمی ایران با مناسبت‌های به‌روزشونده، تمرکز پومودورو، عادت‌ها و یادداشت‌ها. همهٔ داده‌ها فقط روی همین رایانه ذخیره می‌شوند.‬"
  !endif
  !insertmacro MUI_PAGE_WELCOME
!macroend

!macro customUnWelcomePage
  !ifdef MUI_BGCOLOR
    !undef MUI_BGCOLOR
  !endif
  !define MUI_BGCOLOR "0A0A0A"

  !ifdef MUI_TEXTCOLOR
    !undef MUI_TEXTCOLOR
  !endif
  !define MUI_TEXTCOLOR "F4F0E6"

  !ifndef MUI_UNWELCOMEPAGE_TITLE
    !define MUI_UNWELCOMEPAGE_TITLE "‫حذف سامان‬"
  !endif
  !ifndef MUI_UNWELCOMEPAGE_TEXT
    !define MUI_UNWELCOMEPAGE_TEXT "‫برنامه از این دستگاه حذف می‌شود. کارها، عادت‌ها و یادداشت‌های شما پاک نمی‌شوند؛ اگر دوباره سامان را نصب کنید، همه چیز سر جای خود خواهد بود.‬"
  !endif
  !insertmacro MUI_UNPAGE_WELCOME
!macroend

!macro customHeader
  ; a runtime attribute, so being inserted after the pages is fine here
  BrandingText "‫سامان — دفتر عملیات روزانه‬"
!macroend
