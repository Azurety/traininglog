// Your training plan. Edit this file to change exercises, sets and reps.
// Days: 0 = Sunday, 1 = Monday ... 6 = Saturday.
// "gym: true" adds the 10-minute StairMaster/treadmill warm-up note.

const PLAN = {
  ropeMinimum: 500,
  walkMinutes: 20,
  days: {
    0: { name: "Rest day", note: "Easy 500 skips keeps the streak going.", exercises: [] },
    1: {
      name: "Home: core & bands",
      note: "2–3 rounds.",
      exercises: [
        { name: "Band pull-aparts", sets: 3, reps: "15" },
        { name: "Band overhead press", sets: 3, reps: "12–15" },
        { name: "Band lateral raises", sets: 3, reps: "15" },
        { name: "Push-ups", sets: 3, reps: "10–15" },
        { name: "Band glute bridges", sets: 3, reps: "15" },
        { name: "Dead bugs", sets: 3, reps: "10 each side" },
        { name: "Side plank", sets: 3, reps: "20–30 s each side" }
      ]
    },
    2: {
      name: "Gym A: lower body",
      gym: true,
      exercises: [
        { name: "Back squat", sets: 4, reps: "6–8" },
        { name: "Romanian deadlift", sets: 3, reps: "8–10" },
        { name: "Leg press", sets: 3, reps: "10–12" },
        { name: "Leg curl", sets: 3, reps: "10–12" },
        { name: "Calf raises", sets: 3, reps: "12–15" },
        { name: "Back extension", sets: 3, reps: "12–15, slow" },
        { name: "Cable crunch", sets: 3, reps: "12–15" }
      ]
    },
    3: {
      name: "Gym B: upper body",
      gym: true,
      exercises: [
        { name: "Bench press", sets: 4, reps: "6–8" },
        { name: "Lat pulldown", sets: 4, reps: "8–10" },
        { name: "Incline bench press", sets: 3, reps: "8–10" },
        { name: "Seated cable row", sets: 3, reps: "10–12" },
        { name: "Bicep curl", sets: 2, reps: "12" },
        { name: "Tricep pushdown", sets: 2, reps: "12" }
      ]
    },
    4: {
      name: "Home: mobility & light bands",
      note: "15 minutes.",
      exercises: [
        { name: "Band face pulls", sets: 2, reps: "15" },
        { name: "Band lateral walks", sets: 2, reps: "10 steps each way" },
        { name: "Hip flexor stretch", sets: 1, reps: "30 s each side" },
        { name: "Hamstring stretch", sets: 1, reps: "30 s each side" },
        { name: "Thoracic rotations", sets: 1, reps: "10 each side" }
      ]
    },
    5: {
      name: "Gym C: full body",
      gym: true,
      exercises: [
        { name: "Deadlift", sets: 3, reps: "5" },
        { name: "Incline dumbbell press", sets: 3, reps: "8–10" },
        { name: "One-arm dumbbell row", sets: 3, reps: "10 each side" },
        { name: "Reverse lunge", sets: 3, reps: "8–10 each leg" },
        { name: "Back extension", sets: 3, reps: "12–15, slow" },
        { name: "Rower/bike intervals", sets: 8, reps: "30 s hard / 60 s easy", timed: true }
      ]
    },
    6: { name: "Long cardio", note: "45–60 min brisk walk, hike, cycle or swim.", exercises: [] }
  },
  // Extra exercises you can log on any day.
  extraExercises: ["Goblet squat", "Pull-ups", "Trap-bar deadlift", "Dumbbell press"]
};
