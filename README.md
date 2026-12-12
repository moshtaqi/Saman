# Saman · سامان

A daily planner for Windows, designed in Persian from the first screen: Jalali dates, right-to-left layout, Iranian holidays, and a date poster that changes every day.

![The home page: a large date poster, today's tasks, and colour blocks for the week, focus time and habits](docs/screens/home.png)

Most planners treat Persian as a translation. The week starts on the wrong day, dates need converting, and the layout is a mirrored copy of an English one. Saman starts from the Jalali calendar and works outward.

Everything stays on your computer. There is no account, and the only thing the app ever downloads is the holiday calendar, when you ask for it.

## What it does

- **Plan by typing a sentence.** «ورزش هر دوشنبه ساعت ۷ صبح» becomes a 7:00 task that repeats every Monday. It understands days, times, durations, priorities, tags and repeats.
- **Day and week timelines.** Drag tasks to move them, pull an edge to change how long they take, click an empty hour to add one.
- **Jalali calendar** with Iranian holidays and occasions. A built-in set works offline; a fuller one can be refreshed from [PersianHoliday](https://github.com/samanzamani/PersianHoliday).
- **Focus timer** with a small always-on-top card that stays visible over other programs.
- **Habits, notes and statistics**, plus search (`/`) and a command palette (`Ctrl+K`).
- **Backups** every day, checked before they are restored. Import and export to Google Calendar, Outlook and Apple Calendar through `.ics` files.

| | |
|---|---|
| ![Week view](docs/screens/planner.png) | ![Month calendar with holidays](docs/screens/calendar.png) |
| ![Focus timer and today's sessions](docs/screens/focus.png) | ![Charts of focus time](docs/screens/stats.png) |

## Design

**The idea is a printed board, not a dashboard.** Near-black surfaces, a bone-coloured paper poster, hard offset shadows and square corners. Lalezar, a heavy Persian display face, is used only for the poster; Vazirmatn does all the work.

**The poster is never quite the same twice.** Each date sets its own tilt, stroke and colours, and the same date always looks the same. Nowruz, Sizdah Bedar, Mehregan and Yalda get their own.

![The date poster on five days: Nowruz, Sizdah Bedar, Mehregan, an ordinary Saturday, and Yalda night](docs/screens/posters.png)

**Colour has a job.** Yellow means "you can act here" or "this is selected". Blue is the week, crimson is focus, green is habits. The eight main text and background pairs all pass WCAG AA; the lowest is 5.9:1.

**Right-to-left is more than mirroring.** Reading order, keyboard focus order and arrow keys all run the same way. Small things matter too: «۳/۷» can flip to 7/3 in right-to-left text, so Saman writes «۳ از ۷».

**Motion behaves like print.** Things are stamped, pressed and settled. It all switches off if Windows is set to reduce motion.

The full system is in [DESIGN.md](DESIGN.md), and the product thinking is in [PRODUCT.md](PRODUCT.md).

## How it is built

React and TypeScript in front, with a small Rust shell ([Tauri](https://tauri.app)) around the browser engine already in Windows. It began as an Electron app; moving to Tauri took the installed program from 427 MB to one file of about 6 MB.

```text
src/features/    one folder per screen
src/lib/         dates, repeats, sentence parsing, backups, .ics files
src/stores/      saved state, checked and repaired every time it is loaded
src-tauri/src/   tray, floating timer, backups, holiday download
tests/e2e/       whole-app tests in a real browser
```

Dates are stored as Jalali `yyyy-MM-dd`. All date arithmetic goes through one file, [`src/lib/date/service.ts`](src/lib/date/service.ts).

### Run it

You need Node 22, [Rust](https://rustup.rs) and Windows 10 or 11.

```bash
npm install
npm run desktop         # run the app
npm run desktop:build   # make the installer
```

`npm run dev` opens the interface alone in a browser, without the tray, floating timer or holiday download.

### Test it

```bash
npm test                # 85 tests of dates, repeats, parsing, backups and .ics
npm run test:e2e        # 7 whole-app tests in Edge
cd src-tauri && cargo test   # 7 tests of backups and holiday data
```

## Limits

- Windows only, and Persian only.
- The installer is not code-signed, so Windows SmartScreen will warn about it.
- There is no sync between computers; use a backup file to move your data.
- Imported calendar events that repeat every two weeks, or stop on a certain date, are read as simple weekly or daily repeats.

## Credits

[Vazirmatn](https://github.com/rastikerdar/vazirmatn) and [Lalezar](https://github.com/BornaIz/Lalezar) are used under the SIL Open Font License. Holiday data comes from [PersianHoliday](https://github.com/samanzamani/PersianHoliday).

The people, tasks and notes in the pictures are invented.

## Licence

The code is under the [MIT licence](LICENSE). The fonts and holiday data listed above keep their own terms.
