// Ready-made programs the user can load from Plan → "Load a template".
// Each program has the same shape as DEFAULT_PROGRAM in data/plan.js
// (days[0] is Sunday … days[6] is Saturday; see that file's header for slot fields).
import { DEFAULT_PROGRAM } from "./plan.js";

const HABITS = [
  { id: "walk", label: "Lunch walk", target: 20, unit: "min", days: [1, 2, 3, 4, 5] },
  { id: "rope", label: "Jump rope", detail: "Weighted rope", target: 500, unit: "skips", days: [0, 1, 2, 3, 4, 5, 6], guide: "Jump rope" }
];
const EXTRAS = ["Goblet squat", "Pull-ups", "Trap-bar deadlift", "Dumbbell press"];
const WARMUP = "10 min StairMaster or treadmill";
const REST_DAY = { name: "Rest day", type: "rest", note: "Easy walk or stretch.", exercises: [] };
const LONG_CARDIO = { name: "Long cardio", type: "cardio", note: "45–60 min brisk walk, hike, cycle or swim.", target: 45, exercises: [] };

const FULL_BODY_3 = {
  name: "Full body, 3 days",
  habits: HABITS,
  days: [
    REST_DAY,
    {
      name: "Gym A: full body", type: "gym", warmup: WARMUP,
      exercises: [
        { ex: "Back squat", sets: 4, reps: [5, 8], rest: 150, alts: ["Goblet squat", "Leg press"] },
        { ex: "Bench press", sets: 4, reps: [5, 8], rest: 150, alts: ["Dumbbell bench press", "Machine chest press"] },
        { ex: "Seated cable row", sets: 3, reps: [8, 12], rest: 90, alts: ["Chest-supported row", "Machine row"] },
        { ex: "Dumbbell lateral raise", sets: 3, reps: [12, 15], rest: 60, alts: ["Cable lateral raise"] },
        { ex: "Plank", sets: 3, sec: [30, 45], rest: 45 }
      ]
    },
    { name: "Rest day", type: "rest", note: "Easy walk.", exercises: [] },
    {
      name: "Gym B: full body", type: "gym", warmup: WARMUP,
      exercises: [
        { ex: "Romanian deadlift", sets: 3, reps: [6, 8], rest: 150, alts: ["Dumbbell Romanian deadlift"] },
        { ex: "Overhead press", sets: 3, reps: [6, 8], rest: 120, alts: ["Dumbbell press", "Machine shoulder press"] },
        { ex: "Lat pulldown", sets: 3, reps: [8, 12], rest: 90, alts: ["Assisted pull-ups", "Neutral-grip lat pulldown"] },
        { ex: "Leg press", sets: 3, reps: [10, 12], rest: 90, alts: ["Hack squat"] },
        { ex: "Bicep curl", sets: 2, reps: [10, 15], rest: 60 },
        { ex: "Tricep pushdown", sets: 2, reps: [10, 15], rest: 60 }
      ]
    },
    {
      name: "Home: mobility & bands", type: "home", note: "15 minutes, easy.",
      exercises: [
        { ex: "Band pull-aparts", sets: 2, reps: 15, rest: 30 },
        { ex: "Band glute bridges", sets: 2, reps: 15, rest: 30 },
        { ex: "World's greatest stretch", sets: 1, reps: 5, perSide: true },
        { ex: "Hip flexor stretch", sets: 1, sec: 30, perSide: true },
        { ex: "Thoracic rotations", sets: 1, reps: 10, perSide: true }
      ]
    },
    {
      name: "Gym C: full body", type: "gym", warmup: WARMUP,
      exercises: [
        { ex: "Trap-bar deadlift", sets: 3, reps: [5, 6], rest: 180, alts: ["Deadlift"] },
        { ex: "Incline dumbbell press", sets: 3, reps: [8, 10], rest: 90, alts: ["Incline bench press"] },
        { ex: "Chest-supported row", sets: 3, reps: [8, 12], rest: 90, alts: ["One-arm dumbbell row"] },
        { ex: "Walking lunge", sets: 3, reps: [10, 12], perSide: true, rest: 90, alts: ["Reverse lunge"] },
        { ex: "Cable crunch", sets: 3, reps: [12, 15], rest: 60 }
      ]
    },
    LONG_CARDIO
  ],
  extras: EXTRAS
};

const UPPER_LOWER_4 = {
  name: "Upper / lower, 4 days",
  habits: HABITS,
  days: [
    REST_DAY,
    {
      name: "Upper A", type: "gym", warmup: WARMUP,
      exercises: [
        { ex: "Bench press", sets: 4, reps: [5, 8], rest: 150, alts: ["Dumbbell bench press", "Machine chest press"] },
        { ex: "Barbell row", sets: 4, reps: [6, 8], rest: 120, alts: ["Chest-supported row", "Machine row"] },
        { ex: "Overhead press", sets: 3, reps: [8, 10], rest: 120, alts: ["Dumbbell press"] },
        { ex: "Lat pulldown", sets: 3, reps: [8, 12], rest: 90, alts: ["Assisted pull-ups"] },
        { ex: "Bicep curl", sets: 2, reps: [10, 15], rest: 60 },
        { ex: "Tricep pushdown", sets: 2, reps: [10, 15], rest: 60 }
      ]
    },
    {
      name: "Lower A", type: "gym", warmup: WARMUP,
      exercises: [
        { ex: "Back squat", sets: 4, reps: [5, 8], rest: 150, alts: ["Goblet squat", "Hack squat", "Leg press"] },
        { ex: "Romanian deadlift", sets: 3, reps: [8, 10], rest: 120, alts: ["Dumbbell Romanian deadlift"] },
        { ex: "Leg curl", sets: 3, reps: [10, 12], rest: 75, alts: ["Seated leg curl"] },
        { ex: "Calf raises", sets: 3, reps: [12, 15], rest: 60, alts: ["Leg press calf raise"] },
        { ex: "Cable crunch", sets: 3, reps: [12, 15], rest: 60 }
      ]
    },
    { name: "Rest day", type: "rest", note: "Easy walk or stretch.", exercises: [] },
    {
      name: "Upper B", type: "gym", warmup: WARMUP,
      exercises: [
        { ex: "Incline dumbbell press", sets: 4, reps: [6, 10], rest: 120, alts: ["Incline bench press"] },
        { ex: "Seated cable row", sets: 4, reps: [8, 12], rest: 90, alts: ["One-arm dumbbell row"] },
        { ex: "Dumbbell press", sets: 3, reps: [8, 12], rest: 90, alts: ["Machine shoulder press"] },
        { ex: "Neutral-grip lat pulldown", sets: 3, reps: [8, 12], rest: 90, alts: ["Lat pulldown"] },
        { ex: "Dumbbell lateral raise", sets: 3, reps: [12, 15], rest: 60, alts: ["Cable lateral raise"] },
        { ex: "Hammer curl", sets: 2, reps: [10, 15], rest: 60 }
      ]
    },
    {
      name: "Lower B", type: "gym", warmup: WARMUP,
      exercises: [
        { ex: "Trap-bar deadlift", sets: 3, reps: [5, 6], rest: 180, alts: ["Deadlift"] },
        { ex: "Leg press", sets: 3, reps: [10, 12], rest: 90, alts: ["Hack squat"] },
        { ex: "Bulgarian split squat", sets: 3, reps: [8, 10], perSide: true, rest: 90, alts: ["Reverse lunge"] },
        { ex: "Seated leg curl", sets: 3, reps: [10, 12], rest: 75, alts: ["Leg curl"] },
        { ex: "Seated calf raise", sets: 3, reps: [12, 15], rest: 60, alts: ["Calf raises"] },
        { ex: "Plank", sets: 3, sec: [30, 45], rest: 45 }
      ]
    },
    LONG_CARDIO
  ],
  extras: EXTRAS
};

const HOME = {
  name: "Home: bands and bodyweight",
  habits: HABITS,
  days: [
    REST_DAY,
    {
      name: "Home: push & core", type: "home", note: "3 rounds. Slow and controlled.",
      exercises: [
        { ex: "Push-ups", sets: 4, reps: [8, 15], rest: 60, alts: ["Incline push-ups", "Deficit push-ups"] },
        { ex: "Band overhead press", sets: 3, reps: [10, 15], rest: 45 },
        { ex: "Band lateral raises", sets: 3, reps: [12, 15], rest: 30 },
        { ex: "Band tricep extension", sets: 3, reps: [12, 15], rest: 30 },
        { ex: "Dead bugs", sets: 3, reps: 10, perSide: true, rest: 30 },
        { ex: "Plank", sets: 3, sec: [30, 45], rest: 45 }
      ]
    },
    {
      name: "Home: legs & glutes", type: "home", note: "3 rounds.",
      exercises: [
        { ex: "Bodyweight squat", sets: 4, reps: [15, 20], rest: 45, alts: ["Goblet squat"] },
        { ex: "Reverse lunge", sets: 3, reps: [10, 15], perSide: true, rest: 60 },
        { ex: "Band glute bridges", sets: 3, reps: [15, 20], rest: 30, alts: ["Single-leg glute bridge"] },
        { ex: "Band good morning", sets: 3, reps: [12, 15], rest: 45 },
        { ex: "Band lateral walks", sets: 3, reps: 10, perSide: true, note: "steps each way", rest: 30 },
        { ex: "Single-leg glute bridge", sets: 2, reps: [10, 12], perSide: true, rest: 30 }
      ]
    },
    { name: "Rest day", type: "rest", note: "Easy walk or stretch.", exercises: [] },
    {
      name: "Home: pull & core", type: "home", note: "3 rounds.",
      exercises: [
        { ex: "Band row", sets: 4, reps: [10, 15], rest: 45 },
        { ex: "Band lat pulldown", sets: 3, reps: [10, 15], rest: 45, alts: ["Band-assisted pull-ups"] },
        { ex: "Band face pulls", sets: 3, reps: 15, rest: 30 },
        { ex: "Band curl", sets: 3, reps: [12, 15], rest: 30 },
        { ex: "Bird dog", sets: 3, reps: 10, perSide: true, rest: 30 },
        { ex: "Side plank", sets: 3, sec: [20, 30], perSide: true, rest: 30 }
      ]
    },
    {
      name: "Home: full body circuit", type: "home", note: "3 rounds, short rests.",
      exercises: [
        { ex: "Push-ups", sets: 3, reps: [8, 15], rest: 45 },
        { ex: "Bodyweight squat", sets: 3, reps: [15, 20], rest: 30 },
        { ex: "Band row", sets: 3, reps: [12, 15], rest: 30 },
        { ex: "Band glute bridges", sets: 3, reps: 15, rest: 30 },
        { ex: "Band pull-aparts", sets: 3, reps: 15, rest: 30 },
        { ex: "Hollow hold", sets: 3, sec: [20, 30], rest: 30 }
      ]
    },
    LONG_CARDIO
  ],
  extras: ["Goblet squat", "Pull-ups", "Dumbbell press"]
};

export const TEMPLATES = [
  { id: "current", name: "Current default", description: "3 gym days (lower, upper, full body) plus two home band days and a long cardio day.", program: DEFAULT_PROGRAM },
  { id: "full-body-3", name: "Full body, 3 days", description: "Gym on Monday, Wednesday and Friday, a short home mobility day and long cardio on Saturday.", program: FULL_BODY_3 },
  { id: "upper-lower-4", name: "Upper / lower, 4 days", description: "Gym on Monday, Tuesday, Thursday and Friday (upper, lower, upper, lower), cardio on Saturday.", program: UPPER_LOWER_4 },
  { id: "home", name: "Home only", description: "Bands and bodyweight, four short days. No gym needed.", program: HOME }
];
