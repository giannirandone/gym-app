/** Starter exercise library for new accounts. Only a library: routines stay the user's choice. */
export interface CatalogExercise {
  de: string;
  en: string;
  primary: string;
  secondary: string[];
  equipment: 'machine' | 'cable' | 'barbell' | 'dumbbell' | 'bodyweight';
  increment: number;
  tracking?: 'weight_reps' | 'reps_only' | 'duration';
}

export const STARTER_EXERCISES: CatalogExercise[] = [
  { de: 'Bankdrücken (Langhantel)', en: 'Bench Press (Barbell)', primary: 'chest', secondary: ['triceps', 'shoulders'], equipment: 'barbell', increment: 2.5 },
  { de: 'Schrägbankdrücken (Kurzhantel)', en: 'Incline Bench Press (Dumbbell)', primary: 'chest', secondary: ['shoulders', 'triceps'], equipment: 'dumbbell', increment: 2 },
  { de: 'Brustpresse (Maschine)', en: 'Chest Press (Machine)', primary: 'chest', secondary: ['triceps', 'shoulders'], equipment: 'machine', increment: 2.5 },
  { de: 'Butterfly (Maschine)', en: 'Pec Deck (Machine)', primary: 'chest', secondary: [], equipment: 'machine', increment: 2.5 },
  { de: 'Kabelzug-Flys', en: 'Cable Fly', primary: 'chest', secondary: [], equipment: 'cable', increment: 2.5 },
  { de: 'Dips', en: 'Dips', primary: 'chest', secondary: ['triceps'], equipment: 'bodyweight', increment: 2.5, tracking: 'reps_only' },
  { de: 'Liegestütze', en: 'Push-ups', primary: 'chest', secondary: ['triceps'], equipment: 'bodyweight', increment: 1, tracking: 'reps_only' },
  { de: 'Klimmzüge', en: 'Pull-ups', primary: 'lats', secondary: ['biceps', 'upper_back'], equipment: 'bodyweight', increment: 2.5, tracking: 'reps_only' },
  { de: 'Latzug', en: 'Lat Pulldown', primary: 'lats', secondary: ['biceps', 'upper_back'], equipment: 'cable', increment: 2.5 },
  { de: 'Rudern am Kabelzug', en: 'Seated Cable Row', primary: 'upper_back', secondary: ['lats', 'biceps'], equipment: 'cable', increment: 2.5 },
  { de: 'Langhantelrudern', en: 'Barbell Row', primary: 'upper_back', secondary: ['lats', 'biceps'], equipment: 'barbell', increment: 2.5 },
  { de: 'Kurzhantelrudern einarmig', en: 'One-Arm Dumbbell Row', primary: 'lats', secondary: ['upper_back', 'biceps'], equipment: 'dumbbell', increment: 2 },
  { de: 'Reverse Butterfly (Maschine)', en: 'Rear Delt Fly (Machine)', primary: 'shoulders', secondary: ['upper_back'], equipment: 'machine', increment: 2.5 },
  { de: 'Face Pulls', en: 'Face Pull', primary: 'shoulders', secondary: ['upper_back'], equipment: 'cable', increment: 2.5 },
  { de: 'Schulterdrücken (Kurzhantel)', en: 'Shoulder Press (Dumbbell)', primary: 'shoulders', secondary: ['triceps'], equipment: 'dumbbell', increment: 2 },
  { de: 'Schulterpresse (Maschine)', en: 'Shoulder Press (Machine)', primary: 'shoulders', secondary: ['triceps'], equipment: 'machine', increment: 2.5 },
  { de: 'Seitheben (Kurzhantel)', en: 'Lateral Raise (Dumbbell)', primary: 'shoulders', secondary: [], equipment: 'dumbbell', increment: 1 },
  { de: 'Seitheben (Maschine)', en: 'Lateral Raise (Machine)', primary: 'shoulders', secondary: [], equipment: 'machine', increment: 2.5 },
  { de: 'Seitheben am Kabel', en: 'Cable Lateral Raise', primary: 'shoulders', secondary: [], equipment: 'cable', increment: 1.25 },
  { de: 'Bizepscurls (Kurzhantel)', en: 'Bicep Curl (Dumbbell)', primary: 'biceps', secondary: ['forearms'], equipment: 'dumbbell', increment: 1 },
  { de: 'Bizepscurls (Maschine)', en: 'Bicep Curl (Machine)', primary: 'biceps', secondary: [], equipment: 'machine', increment: 2.5 },
  { de: 'Hammercurls', en: 'Hammer Curl', primary: 'biceps', secondary: ['forearms'], equipment: 'dumbbell', increment: 1 },
  { de: 'Trizepsdrücken am Kabel', en: 'Triceps Pushdown', primary: 'triceps', secondary: [], equipment: 'cable', increment: 2.5 },
  { de: 'Überkopf-Trizepsstrecken am Kabel', en: 'Overhead Cable Triceps Extension', primary: 'triceps', secondary: [], equipment: 'cable', increment: 2.5 },
  { de: 'Trizepsmaschine', en: 'Triceps Machine', primary: 'triceps', secondary: [], equipment: 'machine', increment: 2.5 },
  { de: 'Kniebeuge (Langhantel)', en: 'Squat (Barbell)', primary: 'quadriceps', secondary: ['glutes', 'adductors'], equipment: 'barbell', increment: 2.5 },
  { de: 'Beinpresse', en: 'Leg Press', primary: 'quadriceps', secondary: ['glutes'], equipment: 'machine', increment: 5 },
  { de: 'Hackenschmidt-Kniebeuge', en: 'Hack Squat', primary: 'quadriceps', secondary: ['glutes'], equipment: 'machine', increment: 5 },
  { de: 'Beinstrecker (Maschine)', en: 'Leg Extension (Machine)', primary: 'quadriceps', secondary: [], equipment: 'machine', increment: 2.5 },
  { de: 'Bulgarische Split-Kniebeuge', en: 'Bulgarian Split Squat', primary: 'quadriceps', secondary: ['glutes'], equipment: 'dumbbell', increment: 2 },
  { de: 'Rumänisches Kreuzheben', en: 'Romanian Deadlift', primary: 'hamstrings', secondary: ['glutes', 'lower_back'], equipment: 'barbell', increment: 2.5 },
  { de: 'Beinbeuger liegend (Maschine)', en: 'Lying Leg Curl (Machine)', primary: 'hamstrings', secondary: [], equipment: 'machine', increment: 2.5 },
  { de: 'Beinbeuger sitzend (Maschine)', en: 'Seated Leg Curl (Machine)', primary: 'hamstrings', secondary: [], equipment: 'machine', increment: 2.5 },
  { de: 'Hip Thrust', en: 'Hip Thrust', primary: 'glutes', secondary: ['hamstrings'], equipment: 'barbell', increment: 2.5 },
  { de: 'Kreuzheben', en: 'Deadlift', primary: 'lower_back', secondary: ['hamstrings', 'glutes', 'upper_back'], equipment: 'barbell', increment: 2.5 },
  { de: 'Rückenstrecken (Maschine)', en: 'Back Extension (Machine)', primary: 'lower_back', secondary: ['glutes'], equipment: 'machine', increment: 2.5 },
  { de: 'Wadenheben stehend', en: 'Standing Calf Raise', primary: 'calves', secondary: [], equipment: 'machine', increment: 5 },
  { de: 'Wadenheben sitzend', en: 'Seated Calf Raise', primary: 'calves', secondary: [], equipment: 'machine', increment: 2.5 },
  { de: 'Adduktion (Maschine)', en: 'Hip Adduction (Machine)', primary: 'adductors', secondary: [], equipment: 'machine', increment: 5 },
  { de: 'Abduktion (Maschine)', en: 'Hip Abduction (Machine)', primary: 'abductors', secondary: [], equipment: 'machine', increment: 5 },
  { de: 'Crunch (Maschine)', en: 'Crunch (Machine)', primary: 'abdominals', secondary: [], equipment: 'machine', increment: 2.5 },
  { de: 'Beinheben hängend', en: 'Hanging Leg Raise', primary: 'abdominals', secondary: [], equipment: 'bodyweight', increment: 1, tracking: 'reps_only' },
  { de: 'Unterarmstütz (Plank)', en: 'Plank', primary: 'abdominals', secondary: [], equipment: 'bodyweight', increment: 5, tracking: 'duration' },
  { de: 'Shrugs (Kurzhantel)', en: 'Shrug (Dumbbell)', primary: 'traps', secondary: [], equipment: 'dumbbell', increment: 2 },
];
