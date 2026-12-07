// The default training plan. The app uses this until you edit the plan in the
// Plan tab (edits are saved on the phone and take priority over this file;
// Plan → "Reset to default" returns to it).
//
// days[0] is Sunday … days[6] is Saturday.
//
// Day types:
//   gym    – lifting day. Follows the training block: effort (RIR) rises each
//            week and the deload week cuts sets and load.
//   home   – light band / bodyweight / mobility work. Not changed by deloads.
//   cardio – a cardio session (log the minutes on the Today tab).
//   rest   – no session needed; daily habits still count.
//
// Exercise slot fields (only `ex` and `sets` are required):
//   ex       exercise name from the library (data/exercises/*.js)
//   sets     number of working sets
//   reps     a number (10) or a range [8, 12] for double progression
//   sec      a time per set instead of reps, e.g. 30 or [20, 30]
//   perSide  true when the reps or time are per side / per leg
//   rest     rest between sets, in seconds
//   note     a short extra cue shown with the prescription ("slow", "pause at top")
//   alts     swaps to offer first when a machine is busy ["Goblet squat", "Leg press"]
//   rotate   rotate variations block by block, e.g. ["Back squat", "Front squat"]
//   cycle    true/false to force this exercise to follow (or ignore) the block

export const DEFAULT_PROGRAM = {
  name: "3 gym days + home",

  // Daily habits shown as check-offs on the Today tab.
  // A habit with a target and unit gets a number box; reaching the target ticks it.
  habits: [
    { id: "walk", label: "Lunch walk", target: 20, unit: "min", days: [1, 2, 3, 4, 5] },
    { id: "rope", label: "Jump rope", detail: "Weighted rope", target: 500, unit: "skips", days: [0, 1, 2, 3, 4, 5, 6], guide: "Jump rope" }
  ],

  days: [
    { name: "Rest day", type: "rest", note: "Easy 500 skips keeps the streak going.", exercises: [] },
    {
      name: "Home: core & bands",
      type: "home",
      note: "2–3 rounds.",
      exercises: [
        { ex: "Band pull-aparts", sets: 3, reps: 15, rest: 30 },
        { ex: "Band overhead press", sets: 3, reps: [12, 15], rest: 45 },
        { ex: "Band lateral raises", sets: 3, reps: 15, rest: 30 },
        { ex: "Push-ups", sets: 3, reps: [10, 15], rest: 60 },
        { ex: "Band glute bridges", sets: 3, reps: 15, rest: 30 },
        { ex: "Dead bugs", sets: 3, reps: 10, perSide: true, rest: 30 },
        { ex: "Side plank", sets: 3, sec: [20, 30], perSide: true, rest: 30 }
      ]
    },
    {
      name: "Gym A: lower body",
      type: "gym",
      warmup: "10 min StairMaster or treadmill",
      exercises: [
        { ex: "Back squat", sets: 4, reps: [6, 8], rest: 150, alts: ["Goblet squat", "Hack squat", "Leg press"] },
        { ex: "Romanian deadlift", sets: 3, reps: [8, 10], rest: 120, alts: ["Dumbbell Romanian deadlift"] },
        { ex: "Leg press", sets: 3, reps: [10, 12], rest: 90, alts: ["Hack squat", "Bulgarian split squat"] },
        { ex: "Leg curl", sets: 3, reps: [10, 12], rest: 75, alts: ["Seated leg curl"] },
        { ex: "Calf raises", sets: 3, reps: [12, 15], rest: 60, alts: ["Leg press calf raise"] },
        { ex: "Back extension", sets: 3, reps: [12, 15], note: "slow", rest: 60 },
        { ex: "Cable crunch", sets: 3, reps: [12, 15], rest: 60 }
      ]
    },
    {
      name: "Gym B: upper body",
      type: "gym",
      warmup: "10 min StairMaster or treadmill",
      exercises: [
        { ex: "Bench press", sets: 4, reps: [6, 8], rest: 150, alts: ["Dumbbell bench press", "Machine chest press"] },
        { ex: "Lat pulldown", sets: 4, reps: [8, 10], rest: 90, alts: ["Assisted pull-ups", "Neutral-grip lat pulldown"] },
        { ex: "Incline bench press", sets: 3, reps: [8, 10], rest: 120, alts: ["Incline dumbbell press"] },
        { ex: "Seated cable row", sets: 3, reps: [10, 12], rest: 90, alts: ["Chest-supported row", "Machine row"] },
        { ex: "Bicep curl", sets: 2, reps: 12, rest: 60 },
        { ex: "Tricep pushdown", sets: 2, reps: 12, rest: 60 }
      ]
    },
    {
      name: "Home: mobility & light bands",
      type: "home",
      note: "15 minutes.",
      exercises: [
        { ex: "Band face pulls", sets: 2, reps: 15, rest: 30 },
        { ex: "Band lateral walks", sets: 2, reps: 10, perSide: true, note: "steps each way", rest: 30 },
        { ex: "Hip flexor stretch", sets: 1, sec: 30, perSide: true },
        { ex: "Hamstring stretch", sets: 1, sec: 30, perSide: true },
        { ex: "Thoracic rotations", sets: 1, reps: 10, perSide: true }
      ]
    },
    {
      name: "Gym C: full body",
      type: "gym",
      warmup: "10 min StairMaster or treadmill",
      exercises: [
        { ex: "Deadlift", sets: 3, reps: 5, rest: 180, alts: ["Trap-bar deadlift"] },
        { ex: "Incline dumbbell press", sets: 3, reps: [8, 10], rest: 90 },
        { ex: "One-arm dumbbell row", sets: 3, reps: 10, perSide: true, rest: 75 },
        { ex: "Reverse lunge", sets: 3, reps: [8, 10], perSide: true, rest: 90 },
        { ex: "Back extension", sets: 3, reps: [12, 15], note: "slow", rest: 60 },
        { ex: "Rower/bike intervals", sets: 8, sec: 30, note: "hard, then 60 s easy", rest: 60 }
      ]
    },
    { name: "Long cardio", type: "cardio", note: "45–60 min brisk walk, hike, cycle or swim.", target: 45, exercises: [] }
  ],

  // Extra exercises pinned to the top of the exercise picker.
  extras: ["Goblet squat", "Pull-ups", "Trap-bar deadlift", "Dumbbell press"]
};
