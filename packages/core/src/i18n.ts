/**
 * Texts of the engine (reasons, recommendations, badges) in German and English.
 * The language is set once at app start; the engine stays deterministic for a given language.
 */
export type Lang = 'de' | 'en';

let current: Lang = 'de';

export function setLang(lang: Lang): void {
  current = lang;
}

export function getLang(): Lang {
  return current;
}

type Params = Record<string, string | number | null | undefined>;

const DE: Record<string, string> = {
  // progression
  'prog.nonWeighted': 'Kein Gewicht im Spiel, Ziel bleibt wie zuletzt.',
  'prog.noData': 'Keine Arbeitssätze erfasst, Ziel bleibt unverändert.',
  'prog.holdPain': 'Deutlicher Schmerz gemeldet: Gewicht und Wiederholungen bleiben, keine Steigerung.',
  'prog.holdForm': 'Ausführung war unsauber: Gewicht bleibt, erst sauber wiederholen.',
  'prog.increase': 'Alle Sätze am oberen Ende ({repMax} Wdh.): Gewicht steigt auf {load}.',
  'prog.increase2': 'Alle Sätze am oberen Ende ({repMax} Wdh.) und noch mindestens 3 Wdh. Reserve: Gewicht steigt zwei Stufen auf {load}.',
  'prog.decrease': 'Zweimal unter {repMin} Wdh.: eine Stufe zurück auf {load}.',
  'prog.addRep': 'Im Wiederholungsbereich: Gewicht bleibt, eine Wiederholung mehr im schwächsten Satz.',
  'prog.addRepBelow': 'Unter {repMin} Wdh.: Gewicht bleibt, eine Wiederholung mehr im schwächsten Satz. Bleibt es noch einmal darunter, geht es eine Stufe zurück.',
  'prog.addRepReserve': 'Noch viel Reserve (mindestens 3 Wdh.): Gewicht bleibt, eine Wiederholung mehr in jedem Satz. Näher am Versagen wächst der Muskel stärker.',
  'prog.holdFailure': 'Alle Sätze bis zum Versagen (RIR 0): Gewicht und Wiederholungen bleiben.',
  // comeback
  'cb.none': 'Kein Wiedereinstieg nötig.',
  'cb.days': '{n} Tage seit der letzten Ausführung',
  'cb.sick': 'nach Krankheit',
  'cb.load': '{pct} % Gewicht',
  'cb.sets_one': '1 Satz weniger',
  'cb.sets_other': '{n} Sätze weniger',
  'cb.rir': 'Ziel-RIR plus {n}',
  'cb.return': 'Wiedereinstieg geschafft: zurück auf die Ziele von vor der Pause.',
  // dropset
  'drop.trigger': 'Letzter Satz mit {reps} Wdh. erreicht den Auslöser ({trigger}): Dropsatz mit {load} bis kurz vor dem Versagen.',
  'drop.always': 'Direkt nach dem letzten Satz: Dropsatz mit {load} bis kurz vor dem Versagen.',
  // plausibility
  'pl.invalid': 'Ungültiges Gewicht.',
  'pl.change': '{pct} % anders als letztes Mal ({last}). Stimmt das?',
  'pl.grid': 'Passt nicht zur Gewichtsstufe ({inc}).',
  // recommendations
  'rec.painRepeat.title': 'Schmerz bei {name} zum zweiten Mal',
  'rec.painRepeat.why': 'In zwei Einheiten hintereinander gemeldet. Übung pausieren oder mit Claude eine Alternative besprechen?',
  'rec.pain.title': 'Schmerz bei {name} notiert',
  'rec.pain.why': 'Nächstes Mal ohne Steigerung. Tritt er wieder auf, schlage ich eine Pause vor.',
  'rec.gapNever.title': '{muscle}: bisher nie trainiert',
  'rec.gap.title_one': '{muscle}: seit 1 Woche ohne Satz',
  'rec.gap.title_other': '{muscle}: seit {n} Wochen ohne Satz',
  'rec.gap.why': 'Einer deiner Schwerpunkte. Übung ergänzen? Die Auswahl entscheidest du, gern mit Claude.',
  'rec.stall.title': '{name} stagniert seit 3 Einheiten',
  'rec.stall.why': 'Kein höheres geschätztes 1RM. Optionen: anderer Wiederholungsbereich, Entlastungswoche oder Technik prüfen.',
  'rec.week.title_one': 'Noch 1 Einheit bis zum Wochenziel',
  'rec.week.title_other': 'Noch {n} Einheiten bis zum Wochenziel',
  'rec.week.why': 'Ziel: {goal} pro Woche, diese Woche {done}.',
  'rec.weekDone.title': 'Wochenziel erreicht',
  'rec.weekDone.why': '{done} von {goal} Einheiten diese Woche.',
  'rec.long.title': 'Einheit dauerte {n} min',
  'rec.long.why': 'Fürs nächste Mal: „Kürzer trainieren“ im Menü der Session lässt Übungen weg, deren Muskel diese Woche schon genug Sätze hat.',
  'suggest.reason': '{h} h Erholung, dann deine Standardzeit: werktags {wk}, am Wochenende {we} Uhr.',
  'suggest.wait': '{muscles}: zwei Tage Pause, bevor {next} sie wieder fordert (rund 48 h je Muskel). Dann deine Standardzeit: werktags {wk}, am Wochenende {we} Uhr.',
  'suggest.rested': 'Die Muskeln von {next} hatten schon zwei Tage Pause. Deine Standardzeit: werktags {wk}, am Wochenende {we} Uhr.',
  'suggest.other': '{next} fordert andere Muskeln als zuletzt, also schon am nächsten Tag. Deine Standardzeit: werktags {wk}, am Wochenende {we} Uhr.',
  'suggest.nextFallback': 'das nächste Training',
  'prog.fromRoutine': 'Aus {routine}:',
  'group.shoulders': 'Schultern',
  'group.chest': 'Brust',
  'group.triceps': 'Trizeps',
  'group.legsFront': 'Beine vorne',
  'group.core': 'Rumpf',
  'group.legsBack': 'Beine hinten',
  'group.biceps': 'Bizeps',
  'group.back': 'Rücken',
  'goal.vtaper': 'V-Taper: Schulter zu Taille {v}',
  // levers (analysis)
  'lever.volume.title': '{muscle}: {sets} harte Sätze pro Woche',
  'lever.volume.why': 'Unter 10 Sätzen pro Woche wächst ein Muskel messbar weniger. Hier bringt jeder zusätzliche Satz am meisten.',
  'lever.volume.action': 'Am meisten bringt {muscle}: {missing} harte Sätze mehr pro Woche, verteilt auf deine Einheiten.',
  'lever.volumeMany.title': '{n} Schwerpunkte unter 10 harten Sätzen pro Woche',
  'lever.volumeMany.why': 'Pro Woche: {list}. Unter 10 Sätzen wächst ein Muskel messbar weniger, deshalb bringt hier jeder zusätzliche Satz am meisten.',
  'lever.stall.title': '{name}: seit {n} Einheiten kein Fortschritt',
  'lever.stall.why': 'Das geschätzte 1RM steigt nicht mehr. Mehr vom Gleichen bringt hier wenig.',
  'lever.stall.action': 'Wiederholungsbereich wechseln oder eine Entlastungswoche einlegen.',
  'lever.adherence.title': '{avg} Einheiten pro Woche statt {goal}',
  'lever.adherence.why': 'Weniger Einheiten heißt weniger Sätze für alle Muskeln. Das Wochenvolumen ist der stärkste Hebel für Muskelaufbau.',
  'lever.adherence.action': 'Termine fest einplanen, notfalls „Kürzer trainieren“ statt ausfallen lassen.',
  'lever.effort.title': '{pct} % deiner Sätze mit 4 oder mehr Wdh. Reserve',
  'lever.effort.why': 'Sätze weit weg vom Versagen bringen weniger Muskelwachstum. 0 bis 3 Wdh. Reserve gelten als harte Sätze.',
  'lever.effort.action': 'Mehr Gewicht oder mehr Wiederholungen, bis noch 1 bis 3 Wdh. übrig wären.',
  'lever.rate.bulk.title': 'Gewicht steigt {rate} % pro Woche',
  'lever.rate.cut.title': 'Gewicht sinkt {rate} % pro Woche',
  'lever.rate.fast.why': 'Schneller als die Empfehlung ({lo} bis {hi} % pro Woche). Der Überschuss geht dann vor allem ins Fett.',
  'lever.rate.slow.why': 'Langsamer als die Empfehlung ({lo} bis {hi} % pro Woche).',
  'lever.rate.cutFast.why': 'Schneller als {hi} % pro Woche. Dabei steigt das Risiko, Muskelmasse zu verlieren.',
  'lever.rate.action': 'Kalorien leicht anpassen und zwei Wochen beobachten.',
  // badges
  'badge.streak.title': '{n} Wochen am Stück',
  'badge.streak.desc': 'Dein Wochenziel {n} Wochen in Folge erreicht.',
  'badge.sessions.title': '{n} Trainings',
  'badge.sessions.desc': '{n} abgeschlossene Einheiten.',
  'badge.prs.title': '{n} Rekorde',
  'badge.prs.desc': '{n} persönliche Bestleistungen.',
  'badge.volume.title': '{n} t bewegt',
  'badge.volume.desc': 'Insgesamt {n} Tonnen in Arbeitssätzen.',
  'badge.goal.title': 'Ziel erreicht',
  'badge.goal.desc': '{goal}',
  // goals
  'goal.lift': '{name}: {load} × {reps}',
  'goal.body.down': '{metric} auf {value}',
  'goal.body.up': '{metric} auf {value}',
  'goal.habit': '{n} Wochen mit {perWeek} Einheiten',
  'goal.volume': '{muscle}: {sets} Sätze pro Woche',
  // ranking
  'rank.volume': 'Volumen: Platz {rank} von {of} ({routine})',
  'rank.first': 'Höchstes Volumen deiner letzten {of} Einheiten {routine}',
  // misc
  'exercise.fallback': 'Übung',
  'free.title': 'Freies Training',
  'routine.new': 'Neue Routine',
  'reason.added': 'Von dir hinzugefügt.',
  'reason.sets': 'Satzzahl von dir angepasst.',
  'reason.manual': 'Ziel von dir gesetzt.',
};

const EN: Record<string, string> = {
  'prog.nonWeighted': 'No load involved, target stays as last time.',
  'prog.noData': 'No work sets logged, target unchanged.',
  'prog.holdPain': 'Clear pain reported: load and reps stay, no increase.',
  'prog.holdForm': 'Form was poor: load stays, repeat it cleanly first.',
  'prog.increase': 'All sets at the top of the range ({repMax} reps): load goes up to {load}.',
  'prog.increase2': 'All sets at the top of the range ({repMax} reps) with at least 3 reps in reserve: load goes up two steps to {load}.',
  'prog.decrease': 'Twice below {repMin} reps: one step back to {load}.',
  'prog.addRep': 'Within the rep range: load stays, one more rep in the weakest set.',
  'prog.addRepBelow': 'Below {repMin} reps: load stays, one more rep in the weakest set. If it stays below once more, the load goes one step back.',
  'prog.addRepReserve': 'Plenty in reserve (3 or more reps): load stays, one more rep in every set. Muscles grow more when sets end closer to failure.',
  'prog.holdFailure': 'All sets to failure (RIR 0): load and reps stay.',
  'cb.none': 'No comeback needed.',
  'cb.days': '{n} days since you last did it',
  'cb.sick': 'after being ill',
  'cb.load': '{pct} % load',
  'cb.sets_one': '1 set less',
  'cb.sets_other': '{n} sets less',
  'cb.rir': 'target RIR plus {n}',
  'cb.return': 'Comeback done: back to the targets from before the break.',
  'drop.trigger': 'Last set with {reps} reps reaches the trigger ({trigger}): drop set with {load} to just short of failure.',
  'drop.always': 'Right after the last set: drop set with {load} to just short of failure.',
  'pl.invalid': 'Invalid load.',
  'pl.change': '{pct} % different from last time ({last}). Is that right?',
  'pl.grid': 'Does not match the weight steps ({inc}).',
  'rec.painRepeat.title': 'Pain in {name} for the second time',
  'rec.painRepeat.why': 'Reported in two sessions in a row. Pause the exercise or discuss an alternative with Claude?',
  'rec.pain.title': 'Pain in {name} noted',
  'rec.pain.why': 'No increase next time. If it comes back, I will suggest a pause.',
  'rec.gapNever.title': '{muscle}: never trained so far',
  'rec.gap.title_one': '{muscle}: no set for 1 week',
  'rec.gap.title_other': '{muscle}: no set for {n} weeks',
  'rec.gap.why': 'One of your focus muscles. Add an exercise? You choose which one, ideally with Claude.',
  'rec.stall.title': '{name} has stalled for 3 sessions',
  'rec.stall.why': 'No higher estimated 1RM. Options: another rep range, a deload week or checking technique.',
  'rec.week.title_one': '1 more session to your weekly goal',
  'rec.week.title_other': '{n} more sessions to your weekly goal',
  'rec.week.why': 'Goal: {goal} per week, {done} so far this week.',
  'rec.weekDone.title': 'Weekly goal reached',
  'rec.weekDone.why': '{done} of {goal} sessions this week.',
  'rec.long.title': 'Session took {n} min',
  'rec.long.why': 'Next time: "Train shorter" in the session menu drops exercises whose muscle already has enough sets this week.',
  'suggest.reason': '{h} h recovery, then your usual time: weekdays {wk}, weekends {we}.',
  'suggest.wait': '{muscles}: two days of rest before {next} works them again (about 48 h per muscle). Then your usual time: weekdays {wk}, weekends {we}.',
  'suggest.rested': 'The muscles of {next} have had two days of rest already. Your usual time: weekdays {wk}, weekends {we}.',
  'suggest.other': '{next} works other muscles than last time, so the next day works. Your usual time: weekdays {wk}, weekends {we}.',
  'suggest.nextFallback': 'the next session',
  'prog.fromRoutine': 'From {routine}:',
  'group.shoulders': 'Shoulders',
  'group.chest': 'Chest',
  'group.triceps': 'Triceps',
  'group.legsFront': 'Legs front',
  'group.core': 'Core',
  'group.legsBack': 'Legs back',
  'group.biceps': 'Biceps',
  'group.back': 'Back',
  'goal.vtaper': 'V-taper: shoulders to waist {v}',
  'lever.volume.title': '{muscle}: {sets} hard sets per week',
  'lever.volume.why': 'Below 10 sets per week a muscle grows measurably less. Every extra set pays off most here.',
  'lever.volume.action': '{muscle} gains most: {missing} more hard sets per week, spread over your sessions.',
  'lever.volumeMany.title': '{n} focus muscles below 10 hard sets per week',
  'lever.volumeMany.why': 'Per week: {list}. Below 10 sets a muscle grows measurably less, so every extra set pays off most here.',
  'lever.stall.title': '{name}: no progress for {n} sessions',
  'lever.stall.why': 'The estimated 1RM no longer rises. More of the same will do little here.',
  'lever.stall.action': 'Change the rep range or take a deload week.',
  'lever.adherence.title': '{avg} sessions per week instead of {goal}',
  'lever.adherence.why': 'Fewer sessions mean fewer sets for every muscle. Weekly volume is the strongest lever for muscle growth.',
  'lever.adherence.action': 'Book sessions in advance; if time is short, "Train shorter" beats skipping.',
  'lever.effort.title': '{pct} % of your sets with 4 or more reps in reserve',
  'lever.effort.why': 'Sets far from failure produce less muscle growth. 0 to 3 reps in reserve count as hard sets.',
  'lever.effort.action': 'More load or more reps until only 1 to 3 reps would be left.',
  'lever.rate.bulk.title': 'Weight rises {rate} % per week',
  'lever.rate.cut.title': 'Weight drops {rate} % per week',
  'lever.rate.fast.why': 'Faster than recommended ({lo} to {hi} % per week). The surplus then mostly turns into fat.',
  'lever.rate.slow.why': 'Slower than recommended ({lo} to {hi} % per week).',
  'lever.rate.cutFast.why': 'Faster than {hi} % per week. This raises the risk of losing muscle.',
  'lever.rate.action': 'Adjust calories slightly and watch for two weeks.',
  'badge.streak.title': '{n} weeks in a row',
  'badge.streak.desc': 'Weekly goal reached {n} weeks in a row.',
  'badge.sessions.title': '{n} sessions',
  'badge.sessions.desc': '{n} completed sessions.',
  'badge.prs.title': '{n} records',
  'badge.prs.desc': '{n} personal bests.',
  'badge.volume.title': '{n} t lifted',
  'badge.volume.desc': '{n} tonnes in work sets in total.',
  'badge.goal.title': 'Goal reached',
  'badge.goal.desc': '{goal}',
  'goal.lift': '{name}: {load} × {reps}',
  'goal.body.down': '{metric} down to {value}',
  'goal.body.up': '{metric} up to {value}',
  'goal.habit': '{n} weeks with {perWeek} sessions',
  'goal.volume': '{muscle}: {sets} sets per week',
  'rank.volume': 'Volume: rank {rank} of {of} ({routine})',
  'rank.first': 'Highest volume of your last {of} sessions {routine}',
  'exercise.fallback': 'Exercise',
  'free.title': 'Free session',
  'routine.new': 'New routine',
  'reason.added': 'Added by you.',
  'reason.sets': 'Number of sets changed by you.',
  'reason.manual': 'Target set by you.',
};

const MUSCLES: Record<string, [string, string]> = {
  chest: ['Brust', 'Chest'],
  shoulders: ['Schultern', 'Shoulders'],
  biceps: ['Bizeps', 'Biceps'],
  triceps: ['Trizeps', 'Triceps'],
  forearms: ['Unterarme', 'Forearms'],
  lats: ['Latissimus', 'Lats'],
  upper_back: ['Oberer Rücken', 'Upper back'],
  lower_back: ['Unterer Rücken', 'Lower back'],
  traps: ['Nacken', 'Traps'],
  abdominals: ['Bauch', 'Abs'],
  quadriceps: ['Beinstrecker', 'Quads'],
  hamstrings: ['Beinbeuger', 'Hamstrings'],
  glutes: ['Gesäß', 'Glutes'],
  calves: ['Waden', 'Calves'],
  adductors: ['Adduktoren', 'Adductors'],
  abductors: ['Abduktoren', 'Abductors'],
  neck: ['Hals', 'Neck'],
  cardio: ['Cardio', 'Cardio'],
  full_body: ['Ganzkörper', 'Full body'],
  other: ['Sonstiges', 'Other'],
};

export const MUSCLE_KEYS = Object.keys(MUSCLES);

export function muscleName(key: string | null | undefined): string {
  if (!key) return '';
  const m = MUSCLES[key];
  return m ? (current === 'en' ? m[1] : m[0]) : key;
}

/** Number with locale decimal separator, at most `digits` decimals. */
export function num(v: number, digits = 1): string {
  const f = 10 ** digits;
  const r = Math.round(v * f) / f;
  const s = String(r);
  return current === 'de' ? s.replace('.', ',') : s;
}

export function tr(key: string, p: Params = {}): string {
  const dict = current === 'en' ? EN : DE;
  let k = key;
  if (typeof p.n === 'number') {
    const plural = p.n === 1 ? `${key}_one` : `${key}_other`;
    if (dict[plural] != null || DE[plural] != null) k = plural;
  }
  const s = dict[k] ?? DE[k] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, name: string) => (p[name] == null ? '' : String(p[name])));
}
