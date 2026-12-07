// Push exercise library: horizontal and vertical pressing, shoulders and triceps.
// Ids are referenced by variations, easier and harder, so don't rename them.

export default [
  {
    id: "push-ups",
    name: "Push-ups",
    pattern: "Horizontal push",
    equipment: "bodyweight",
    kind: "bodyweight",
    level: "beginner",
    muscles: { primary: ["chest", "triceps"], secondary: ["shoulders", "core"] },
    easier: "incline-push-ups",
    harder: "deficit-push-ups",
    variations: ["incline-push-ups", "deficit-push-ups", "db-bench-press", "machine-chest-press", "dips"],
    setup: "Hands slightly wider than shoulders, body in one straight line from head to heels.",
    cues: [
      "Brace your abs and squeeze your glutes before you move.",
      "Lower until your chest is between your hands, elbows around 45 degrees.",
      "Push the floor away and finish tall without letting the hips sag."
    ],
    mistakes: ["Hips sagging", "Elbows flared straight out to 90 degrees", "Dropping the head toward the floor first"]
  },
  {
    id: "incline-push-ups",
    name: "Incline push-ups",
    pattern: "Horizontal push",
    equipment: "bodyweight",
    kind: "bodyweight",
    level: "beginner",
    muscles: { primary: ["chest", "triceps"], secondary: ["shoulders", "core"] },
    harder: "push-ups",
    variations: ["push-ups", "machine-chest-press", "incline-db-press", "db-bench-press"],
    setup: "Hands on a bench or sturdy raised surface, slightly wider than shoulders, body in one straight line.",
    cues: [
      "Brace your abs and squeeze your glutes before you lower.",
      "Lower your chest toward the edge with elbows at about 45 degrees.",
      "Press the surface away and keep your hips level with your shoulders."
    ],
    mistakes: ["Hips sagging", "Elbows flared straight out", "Setting the surface too low to progress"]
  },
  {
    id: "deficit-push-ups",
    name: "Deficit push-ups",
    pattern: "Horizontal push",
    equipment: "bodyweight",
    kind: "bodyweight",
    level: "intermediate",
    muscles: { primary: ["chest", "triceps"], secondary: ["shoulders", "core"] },
    easier: "push-ups",
    variations: ["push-ups", "db-bench-press", "machine-chest-press", "bench-press"],
    setup: "Hands on two sturdy handles or plates so your chest can drop below your hands, body in one straight line.",
    cues: [
      "Keep your core braced so the body moves as one unit.",
      "Lower under control until your chest is level with or just below your hands.",
      "Press up smoothly and keep your elbows tracking back, not out."
    ],
    mistakes: ["Hips sagging", "Dropping the chest with no control", "Letting the head lead the movement"]
  },
  {
    id: "bench-press",
    name: "Bench press",
    pattern: "Horizontal push",
    equipment: "barbell",
    kind: "weight",
    level: "intermediate",
    muscles: { primary: ["chest", "triceps"], secondary: ["shoulders"] },
    easier: "db-bench-press",
    variations: ["db-bench-press", "machine-chest-press", "close-grip-bench", "incline-bench-press", "push-ups"],
    setup: "Feet planted, shoulder blades pulled back and down, grip just outside shoulder-width.",
    cues: [
      "Unrack with straight wrists and the bar over your mid-chest.",
      "Lower to your lower chest with elbows around 45 to 60 degrees from your body.",
      "Press up and slightly back while keeping the shoulders set."
    ],
    mistakes: ["Bouncing the bar off the chest", "Flaring the elbows straight out", "Lifting the hips off the bench"]
  },
  {
    id: "close-grip-bench",
    name: "Close-grip bench press",
    pattern: "Horizontal push",
    equipment: "barbell",
    kind: "weight",
    level: "intermediate",
    muscles: { primary: ["triceps", "chest"], secondary: ["shoulders"] },
    variations: ["bench-press", "db-bench-press", "skull-crushers", "tricep-pushdown"],
    setup: "Lie on the bench with hands about shoulder-width apart, feet planted and shoulder blades set.",
    cues: [
      "Keep your elbows tucked closer to your ribs than in a standard bench press.",
      "Lower the bar to your lower chest with control.",
      "Press up by driving through your triceps and keep the wrists stacked."
    ],
    mistakes: ["Grip so narrow that the wrists hurt", "Flaring the elbows out", "Bouncing the bar off the chest"]
  },
  {
    id: "db-bench-press",
    name: "Dumbbell bench press",
    pattern: "Horizontal push",
    equipment: "dumbbell",
    kind: "weight",
    level: "beginner",
    muscles: { primary: ["chest", "triceps"], secondary: ["shoulders"] },
    harder: "bench-press",
    variations: ["bench-press", "machine-chest-press", "incline-db-press", "push-ups"],
    setup: "Lie on a flat bench with a dumbbell in each hand resting on your thighs, then kick them up to your chest.",
    cues: [
      "Press the dumbbells up over your mid-chest with palms facing forward.",
      "Lower until your elbows are just below bench level, with a full stretch across the chest.",
      "Keep your feet planted and your shoulder blades pulled back and down."
    ],
    mistakes: ["Letting the dumbbells drift apart at the top", "Flaring the elbows straight out", "Lifting the hips off the bench"]
  },
  {
    id: "incline-bench-press",
    name: "Incline bench press",
    pattern: "Horizontal push",
    equipment: "barbell",
    kind: "weight",
    level: "intermediate",
    muscles: { primary: ["chest"], secondary: ["triceps", "shoulders"] },
    easier: "incline-db-press",
    variations: ["incline-db-press", "bench-press", "machine-chest-press", "incline-push-ups"],
    setup: "Set the bench around 30 to 45 degrees, feet planted, shoulder blades set.",
    cues: [
      "Lower the bar to your upper chest with elbows slightly tucked.",
      "Keep your wrists stacked over your elbows.",
      "Press up without losing your shoulder position."
    ],
    mistakes: ["Setting the bench too steep", "Letting the bar drift toward the neck", "Hips lifting off the bench"]
  },
  {
    id: "incline-db-press",
    name: "Incline dumbbell press",
    pattern: "Horizontal push",
    equipment: "dumbbell",
    kind: "weight",
    level: "intermediate",
    muscles: { primary: ["chest"], secondary: ["triceps", "shoulders"] },
    harder: "incline-bench-press",
    variations: ["incline-bench-press", "machine-chest-press", "db-bench-press", "incline-push-ups"],
    setup: "Bench around 30 to 45 degrees, dumbbells at your upper chest, shoulder blades set.",
    cues: [
      "Press up and slightly together.",
      "Keep your elbows under your wrists.",
      "Lower with control to a comfortable stretch."
    ],
    mistakes: ["Banging the dumbbells together", "Flaring the elbows", "Arching off the bench"]
  },
  {
    id: "machine-chest-press",
    name: "Machine chest press",
    pattern: "Horizontal push",
    equipment: "machine",
    kind: "weight",
    level: "beginner",
    muscles: { primary: ["chest"], secondary: ["triceps", "shoulders"] },
    variations: ["db-bench-press", "bench-press", "incline-db-press", "push-ups"],
    setup: "Adjust the seat so the handles line up with mid-chest, back flat against the pad, feet planted.",
    cues: [
      "Set your shoulder blades back and down before you press.",
      "Press the handles forward until your arms are nearly straight without locking out hard.",
      "Return slowly until you feel a comfortable stretch across the chest."
    ],
    mistakes: ["Lifting the back off the pad", "Letting the shoulders roll forward", "Bouncing the stack at the bottom"]
  },
  {
    id: "cable-fly",
    name: "Cable fly",
    pattern: "Horizontal push",
    equipment: "cable",
    kind: "weight",
    level: "intermediate",
    muscles: { primary: ["chest"], secondary: ["shoulders"] },
    easier: "pec-deck",
    variations: ["pec-deck", "db-bench-press", "machine-chest-press", "push-ups"],
    setup: "Set the pulleys around shoulder height, step forward into a split stance, and hold the handles with a soft bend in the elbows.",
    cues: [
      "Bring the handles together in a wide hugging arc in front of your chest.",
      "Keep the same soft elbow bend throughout so the chest does the work.",
      "Let your arms open slowly until you feel a stretch across your chest."
    ],
    mistakes: ["Turning the movement into a press", "Using too much weight and swinging", "Leaning too far forward"]
  },
  {
    id: "pec-deck",
    name: "Pec deck",
    pattern: "Horizontal push",
    equipment: "machine",
    kind: "weight",
    level: "beginner",
    muscles: { primary: ["chest"], secondary: ["shoulders"] },
    harder: "cable-fly",
    variations: ["cable-fly", "machine-chest-press", "db-bench-press", "push-ups"],
    setup: "Sit with your back flat against the pad, forearms on the pads, and adjust the seat so the pads sit at mid-chest.",
    cues: [
      "Bring the pads together in front of your chest with a slight bend in the elbows.",
      "Squeeze your chest for a beat at the middle of the movement.",
      "Open slowly until you feel a comfortable stretch."
    ],
    mistakes: ["Using the arms instead of the chest", "Letting the back come off the pad", "Slamming the pads together"]
  },
  {
    id: "dips",
    name: "Dips",
    pattern: "Vertical push",
    equipment: "bodyweight",
    kind: "bodyweight",
    level: "intermediate",
    muscles: { primary: ["triceps", "chest"], secondary: ["shoulders"] },
    variations: ["close-grip-bench", "deficit-push-ups", "push-ups", "tricep-pushdown"],
    setup: "Support yourself on parallel bars with arms straight, shoulders pulled down away from your ears.",
    cues: [
      "Lower under control until your upper arms are about parallel to the floor.",
      "Keep your chest up and your elbows tracking back.",
      "Press up until your arms are straight without shrugging."
    ],
    mistakes: ["Dropping too deep into the shoulders", "Swinging the legs for momentum", "Shrugging at the top"]
  },
  {
    id: "overhead-press",
    name: "Overhead press",
    pattern: "Vertical push",
    equipment: "barbell",
    kind: "weight",
    level: "intermediate",
    muscles: { primary: ["shoulders"], secondary: ["triceps", "core"] },
    easier: "dumbbell-press",
    variations: ["dumbbell-press", "machine-shoulder-press", "landmine-press", "band-overhead-press"],
    setup: "Bar on the front of your shoulders, hands just outside shoulder-width, feet hip-width and glutes braced.",
    cues: [
      "Brace your trunk, then press the bar up and slightly back over your head.",
      "Move your head back to let the bar pass, then finish with your head through the arms.",
      "Lower the bar with control back to the front of your shoulders."
    ],
    mistakes: ["Leaning back to finish the press", "Flaring the ribs", "Pressing the bar behind your head"]
  },
  {
    id: "dumbbell-press",
    name: "Dumbbell press",
    aliases: ["Dumbbell shoulder press", "Seated dumbbell press"],
    pattern: "Vertical push",
    equipment: "dumbbell",
    kind: "weight",
    level: "beginner",
    muscles: { primary: ["shoulders"], secondary: ["triceps"] },
    easier: "band-overhead-press",
    harder: "overhead-press",
    variations: ["overhead-press", "machine-shoulder-press", "landmine-press", "band-overhead-press"],
    setup: "Sit or stand with dumbbells at shoulder height and wrists stacked.",
    cues: [
      "Press up and slightly in.",
      "Keep your ribs down and your core braced.",
      "Lower to shoulder height with control."
    ],
    mistakes: ["Leaning back", "Elbows flaring out", "Banging the weights together"]
  },
  {
    id: "machine-shoulder-press",
    name: "Machine shoulder press",
    pattern: "Vertical push",
    equipment: "machine",
    kind: "weight",
    level: "beginner",
    muscles: { primary: ["shoulders"], secondary: ["triceps"] },
    variations: ["dumbbell-press", "overhead-press", "landmine-press"],
    setup: "Adjust the seat so the handles start at about shoulder height, back flat against the pad, feet planted.",
    cues: [
      "Press the handles up until your arms are nearly straight without locking out hard.",
      "Keep your back and head against the pad throughout.",
      "Lower slowly until your elbows are at about shoulder height."
    ],
    mistakes: ["Arching the lower back off the pad", "Shrugging the shoulders up", "Dropping the weight back down"]
  },
  {
    id: "landmine-press",
    name: "Landmine press",
    pattern: "Vertical push",
    equipment: "barbell",
    kind: "weight",
    level: "intermediate",
    unilateral: true,
    muscles: { primary: ["shoulders"], secondary: ["chest", "triceps", "core"] },
    variations: ["dumbbell-press", "machine-shoulder-press", "overhead-press", "band-overhead-press"],
    setup: "Stand facing the anchored end of the bar, feet staggered, with one end in one hand at shoulder height.",
    cues: [
      "Brace your trunk and keep your hips square as you press.",
      "Press up and slightly forward along the arc of the bar.",
      "Lower under control back to shoulder height."
    ],
    mistakes: ["Rotating the hips and torso", "Leaning back to finish", "Letting the elbow flare out"]
  },
  {
    id: "band-overhead-press",
    name: "Band overhead press",
    pattern: "Vertical push",
    equipment: "band",
    kind: "band",
    level: "beginner",
    muscles: { primary: ["shoulders"], secondary: ["triceps", "core"] },
    harder: "dumbbell-press",
    variations: ["dumbbell-press", "machine-shoulder-press", "landmine-press", "overhead-press"],
    setup: "Stand on the middle of the band, handles at shoulder height, ribs stacked over hips.",
    cues: [
      "Brace your trunk, then press up and slightly forward.",
      "Let your shoulder blades rotate upward at the top.",
      "Lower under control until your hands are back at shoulder height."
    ],
    mistakes: ["Leaning back to finish the press", "Flaring the ribs", "Pressing behind your head"]
  },
  {
    id: "db-lateral-raise",
    name: "Dumbbell lateral raise",
    pattern: "Shoulders",
    equipment: "dumbbell",
    kind: "weight",
    level: "beginner",
    muscles: { primary: ["shoulders"], secondary: [] },
    easier: "band-lateral-raises",
    variations: ["cable-lateral-raise", "band-lateral-raises", "rear-delt-fly"],
    setup: "Stand tall with a dumbbell in each hand at your sides, palms facing in and a slight bend in the elbows.",
    cues: [
      "Lead with your elbows and raise the dumbbells out to the sides to about shoulder height.",
      "Keep your wrists neutral and your traps relaxed.",
      "Lower slowly instead of letting the weights drop."
    ],
    mistakes: ["Swinging the body to lift the weight", "Shrugging at the top", "Raising well above shoulder height"]
  },
  {
    id: "cable-lateral-raise",
    name: "Cable lateral raise",
    pattern: "Shoulders",
    equipment: "cable",
    kind: "weight",
    level: "beginner",
    muscles: { primary: ["shoulders"], secondary: [] },
    variations: ["db-lateral-raise", "band-lateral-raises", "rear-delt-fly"],
    setup: "Stand side-on to a low pulley, hold the handle in the hand farthest from the stack, and keep a slight bend in the elbow.",
    cues: [
      "Raise your arm out to the side to about shoulder height.",
      "Keep your torso still and your shoulders down.",
      "Lower slowly to control the cable on the way back."
    ],
    mistakes: ["Leaning away from the cable", "Shrugging the shoulder up", "Using momentum from the hips"]
  },
  {
    id: "band-lateral-raises",
    name: "Band lateral raises",
    pattern: "Shoulders",
    equipment: "band",
    kind: "band",
    level: "beginner",
    muscles: { primary: ["shoulders"], secondary: [] },
    harder: "db-lateral-raise",
    variations: ["db-lateral-raise", "cable-lateral-raise", "rear-delt-fly"],
    setup: "Stand on the band, handles at your sides, elbows slightly bent.",
    cues: [
      "Lead with your elbows and raise to about shoulder height.",
      "Keep wrists neutral and traps relaxed.",
      "Lower slowly instead of letting the band pull you down."
    ],
    mistakes: ["Swinging the arms", "Shrugging at the top", "Raising well above shoulder height"]
  },
  {
    id: "tricep-pushdown",
    name: "Tricep pushdown",
    pattern: "Arms",
    equipment: "cable",
    kind: "weight",
    level: "beginner",
    muscles: { primary: ["triceps"], secondary: [] },
    easier: "band-tricep-extension",
    variations: ["overhead-tricep-extension", "band-tricep-extension", "skull-crushers"],
    setup: "Elbows at your sides, slight forward lean, attachment around chest height.",
    cues: [
      "Keep your upper arms still and press the handle down.",
      "Lock out without shrugging your shoulders.",
      "Return until your forearms are near 90 degrees."
    ],
    mistakes: ["Elbows flaring out", "Leaning your body weight onto the stack", "Using short, partial reps"]
  },
  {
    id: "overhead-tricep-extension",
    name: "Overhead tricep extension",
    pattern: "Arms",
    equipment: "cable",
    kind: "weight",
    level: "beginner",
    muscles: { primary: ["triceps"], secondary: [] },
    variations: ["tricep-pushdown", "skull-crushers", "band-tricep-extension"],
    setup: "Face away from a high pulley with the rope behind your head, elbows pointing up and close to your ears.",
    cues: [
      "Keep your elbows pointing up and still while you extend your forearms.",
      "Straighten your arms until they are overhead, then control the return.",
      "Feel a stretch behind the upper arm at the bottom of each rep."
    ],
    mistakes: ["Letting the elbows flare wide", "Arching the lower back", "Using the shoulders to swing the weight"]
  },
  {
    id: "skull-crushers",
    name: "Skull crushers",
    pattern: "Arms",
    equipment: "barbell",
    kind: "weight",
    level: "intermediate",
    muscles: { primary: ["triceps"], secondary: [] },
    variations: ["close-grip-bench", "tricep-pushdown", "overhead-tricep-extension"],
    setup: "Lie on a bench holding an EZ bar or barbell over your chest with a grip about shoulder-width.",
    cues: [
      "Keep your upper arms fixed and bend only at the elbows.",
      "Lower the bar toward your forehead or just behind your head with control.",
      "Extend your arms back to the start without flaring the elbows."
    ],
    mistakes: ["Letting the elbows drift wide", "Lowering the bar too fast", "Lifting the shoulders off the bench"]
  },
  {
    id: "band-tricep-extension",
    name: "Band tricep extension",
    pattern: "Arms",
    equipment: "band",
    kind: "band",
    level: "beginner",
    muscles: { primary: ["triceps"], secondary: [] },
    harder: "tricep-pushdown",
    variations: ["tricep-pushdown", "overhead-tricep-extension", "skull-crushers"],
    setup: "Anchor the band above head height, face away from it, and hold the handle with elbows close to your head.",
    cues: [
      "Keep your elbows still and extend your forearms down.",
      "Squeeze your triceps at the bottom of the rep.",
      "Return slowly so the band stays under tension."
    ],
    mistakes: ["Letting the elbows drift forward", "Using the shoulders to push", "Anchoring the band too low"]
  }
];
