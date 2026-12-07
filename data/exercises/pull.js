// Exercise library: pull movements (vertical and horizontal pulls, rear delts, arm curls).
// Ids are referenced by variations, easier and harder, so do not rename them.
export default [
  {
    id: "pull-ups",
    name: "Pull-ups",
    pattern: "Vertical pull",
    equipment: "bodyweight",
    kind: "bodyweight",
    level: "intermediate",
    muscles: { primary: ["back"], secondary: ["biceps"] },
    easier: "assisted-pull-ups",
    variations: ["chin-ups", "assisted-pull-ups", "lat-pulldown", "band-assisted-pull-ups", "inverted-row"],
    setup: "Hang from the bar with an overhand grip and your shoulders active.",
    cues: [
      "Pull your shoulder blades down first.",
      "Drive your elbows toward your ribs and bring your chest toward the bar.",
      "Lower to a full hang with control."
    ],
    mistakes: ["Swinging for momentum", "Stopping halfway", "Shrugging at the top"]
  },
  {
    id: "chin-ups",
    name: "Chin-ups",
    pattern: "Vertical pull",
    equipment: "bodyweight",
    kind: "bodyweight",
    level: "intermediate",
    muscles: { primary: ["back"], secondary: ["biceps"] },
    easier: "assisted-pull-ups",
    variations: ["pull-ups", "assisted-pull-ups", "lat-pulldown", "band-assisted-pull-ups"],
    setup: "Hang from the bar with an underhand, shoulder-width grip and your shoulders active.",
    cues: [
      "Pull your chest toward the bar while driving your elbows down.",
      "Keep your ribs down and avoid swinging your legs.",
      "Lower under control to a full hang."
    ],
    mistakes: ["Swinging for momentum", "Stopping short of the bar", "Letting the shoulders shrug up"]
  },
  {
    id: "assisted-pull-ups",
    name: "Assisted pull-ups",
    pattern: "Vertical pull",
    equipment: "machine",
    kind: "weight",
    assisted: true,
    level: "beginner",
    muscles: { primary: ["back"], secondary: ["biceps"] },
    harder: "pull-ups",
    variations: ["band-assisted-pull-ups", "lat-pulldown", "neutral-grip-pulldown", "inverted-row"],
    setup: "Stand on the platform, grip the bar at about shoulder-width, and let the pad take part of your weight. Log the assistance weight, not your body weight; less assistance means progress.",
    cues: [
      "Pull your shoulder blades down before you bend your elbows.",
      "Lower under control rather than dropping onto the pad.",
      "Reduce the assistance gradually as you get stronger."
    ],
    mistakes: ["Using momentum to finish the rep", "Cutting the range of motion short", "Jumping off the platform"]
  },
  {
    id: "band-assisted-pull-ups",
    name: "Band-assisted pull-ups",
    pattern: "Vertical pull",
    equipment: "band",
    kind: "band",
    level: "beginner",
    muscles: { primary: ["back"], secondary: ["biceps"] },
    harder: "pull-ups",
    variations: ["assisted-pull-ups", "lat-pulldown", "band-lat-pulldown", "inverted-row"],
    setup: "Loop a band over the bar and place one knee or foot in the band, hands at shoulder-width.",
    cues: [
      "Pull your shoulder blades down before you bend your elbows.",
      "Keep your ribs down and your body as still as you can.",
      "Lower slowly until your arms are straight."
    ],
    mistakes: ["Using a band that is too light to help", "Swinging the legs", "Stopping the rep before the top"]
  },
  {
    id: "lat-pulldown",
    name: "Lat pulldown",
    pattern: "Vertical pull",
    equipment: "cable",
    kind: "weight",
    level: "beginner",
    muscles: { primary: ["back"], secondary: ["biceps"] },
    harder: "pull-ups",
    variations: ["neutral-grip-pulldown", "assisted-pull-ups", "pull-ups", "band-lat-pulldown", "straight-arm-pulldown"],
    setup: "Thighs under the pad, grip slightly wider than shoulder-width.",
    cues: [
      "Start by pulling your shoulder blades down.",
      "Bring the bar to your upper chest with your elbows moving down and back.",
      "Return slowly until your arms are straight and you feel a full stretch."
    ],
    mistakes: ["Leaning far back and rowing the weight", "Pulling behind the neck", "Using momentum from the torso"]
  },
  {
    id: "neutral-grip-pulldown",
    name: "Neutral-grip lat pulldown",
    pattern: "Vertical pull",
    equipment: "cable",
    kind: "weight",
    level: "beginner",
    muscles: { primary: ["back"], secondary: ["biceps"] },
    variations: ["lat-pulldown", "straight-arm-pulldown", "band-lat-pulldown", "assisted-pull-ups"],
    setup: "Sit with your thighs under the pad and grip the neutral handle with palms facing each other.",
    cues: [
      "Pull your shoulder blades down before you bend your elbows.",
      "Bring the handle to your upper chest with your torso tall.",
      "Return slowly until your arms are straight."
    ],
    mistakes: ["Leaning far back and rowing the weight", "Using momentum from the torso", "Letting the shoulders shrug up"]
  },
  {
    id: "straight-arm-pulldown",
    name: "Straight-arm pulldown",
    pattern: "Vertical pull",
    equipment: "cable",
    kind: "weight",
    level: "beginner",
    muscles: { primary: ["back"], secondary: ["shoulders"] },
    variations: ["band-lat-pulldown", "lat-pulldown", "neutral-grip-pulldown"],
    setup: "Stand facing a high cable with straight arms, grip the bar about shoulder-width, and step back slightly.",
    cues: [
      "Keep your arms nearly straight and move from the shoulders.",
      "Pull the bar down in an arc toward your thighs.",
      "Squeeze your lats at the bottom, then return slowly."
    ],
    mistakes: ["Bending the elbows into a row", "Leaning forward and using body weight", "Letting the bar drift forward"]
  },
  {
    id: "band-lat-pulldown",
    name: "Band lat pulldown",
    pattern: "Vertical pull",
    equipment: "band",
    kind: "band",
    level: "beginner",
    muscles: { primary: ["back"], secondary: ["biceps"] },
    variations: ["straight-arm-pulldown", "lat-pulldown", "band-assisted-pull-ups", "band-row"],
    setup: "Anchor the band high above you, then kneel or stand with a hand on each end.",
    cues: [
      "Pull your elbows down toward your ribs.",
      "Keep your torso steady and your chest tall.",
      "Return slowly until your arms are straight."
    ],
    mistakes: ["Leaning back to pull", "Anchoring the band too low", "Using momentum to bounce the band"]
  },
  {
    id: "seated-cable-row",
    name: "Seated cable row",
    pattern: "Horizontal pull",
    equipment: "cable",
    kind: "weight",
    level: "beginner",
    muscles: { primary: ["back"], secondary: ["biceps", "shoulders"] },
    harder: "barbell-row",
    variations: ["machine-row", "chest-supported-row", "band-row", "one-arm-db-row"],
    setup: "Feet braced, knees soft, torso tall, arms extended.",
    cues: [
      "Pull your elbows back and squeeze your shoulder blades together.",
      "Keep your torso still; don't rock for momentum.",
      "Return until your arms are straight and your shoulders are controlled."
    ],
    mistakes: ["Leaning back at the finish", "Shrugging the shoulders", "Yanking with the lower back"]
  },
  {
    id: "one-arm-db-row",
    name: "One-arm dumbbell row",
    pattern: "Horizontal pull",
    equipment: "dumbbell",
    kind: "weight",
    level: "beginner",
    unilateral: true,
    muscles: { primary: ["back"], secondary: ["biceps", "shoulders"] },
    variations: ["chest-supported-row", "seated-cable-row", "machine-row", "band-row"],
    setup: "Hand and knee on the bench, back flat, dumbbell hanging under your shoulder.",
    cues: [
      "Pull your elbow toward your hip while keeping your torso square.",
      "Squeeze your shoulder blade at the top.",
      "Lower to a full stretch without twisting."
    ],
    mistakes: ["Rotating the torso", "Shrugging the weight up", "Yanking with momentum"]
  },
  {
    id: "barbell-row",
    name: "Barbell row",
    pattern: "Horizontal pull",
    equipment: "barbell",
    kind: "weight",
    level: "intermediate",
    muscles: { primary: ["back"], secondary: ["biceps", "shoulders", "lowerback"] },
    variations: ["chest-supported-row", "machine-row", "seated-cable-row", "one-arm-db-row"],
    setup: "Hinge forward from the hips with a flat back, knees soft, and the bar hanging from straight arms.",
    cues: [
      "Brace your trunk and keep your back flat throughout.",
      "Pull the bar toward your lower ribs while your elbows travel back.",
      "Lower the bar under control to full arm extension."
    ],
    mistakes: ["Rounding the lower back", "Standing up to swing the weight", "Pulling the bar high toward the chest"]
  },
  {
    id: "chest-supported-row",
    name: "Chest-supported row",
    pattern: "Horizontal pull",
    equipment: "dumbbell",
    kind: "weight",
    level: "beginner",
    muscles: { primary: ["back"], secondary: ["biceps", "shoulders"] },
    variations: ["seated-cable-row", "machine-row", "one-arm-db-row", "band-row"],
    setup: "Lie chest-down on an incline bench set to a comfortable angle, with dumbbells hanging under your shoulders.",
    cues: [
      "Pull your elbows back and squeeze your shoulder blades together.",
      "Keep your chest pressed into the pad throughout.",
      "Lower until your shoulders are fully stretched."
    ],
    mistakes: ["Lifting the chest off the pad", "Shrugging the weights up", "Using momentum to swing the weights"]
  },
  {
    id: "machine-row",
    name: "Machine row",
    pattern: "Horizontal pull",
    equipment: "machine",
    kind: "weight",
    level: "beginner",
    muscles: { primary: ["back"], secondary: ["biceps", "shoulders"] },
    variations: ["seated-cable-row", "chest-supported-row", "band-row", "one-arm-db-row"],
    setup: "Chest against the pad, handles at arm's length, and feet braced on the platform.",
    cues: [
      "Pull the handles toward your torso and keep your chest on the pad.",
      "Lead with your elbows and squeeze your shoulder blades together.",
      "Return until your arms are straight and your shoulders are controlled."
    ],
    mistakes: ["Shrugging the shoulders", "Rocking the torso for momentum", "Letting the chest lift off the pad"]
  },
  {
    id: "inverted-row",
    name: "Inverted row",
    pattern: "Horizontal pull",
    equipment: "bodyweight",
    kind: "bodyweight",
    level: "beginner",
    muscles: { primary: ["back"], secondary: ["biceps", "shoulders", "core"] },
    harder: "pull-ups",
    variations: ["band-row", "chest-supported-row", "machine-row", "seated-cable-row"],
    setup: "Set a bar at about hip height in a rack or Smith machine, grip it overhand, and lie under it with your heels down and body straight.",
    cues: [
      "Keep your body in one straight line from head to heels.",
      "Pull your chest toward the bar and squeeze your shoulder blades.",
      "Lower with control until your arms are straight."
    ],
    mistakes: ["Letting the hips sag", "Shrugging the shoulders up", "Pulling the hips up to cheat"]
  },
  {
    id: "band-row",
    name: "Band row",
    pattern: "Horizontal pull",
    equipment: "band",
    kind: "band",
    level: "beginner",
    muscles: { primary: ["back"], secondary: ["biceps", "shoulders"] },
    variations: ["seated-cable-row", "machine-row", "inverted-row", "chest-supported-row"],
    setup: "Anchor the band at chest height and sit or stand tall with the band in both hands.",
    cues: [
      "Pull your elbows back and squeeze your shoulder blades.",
      "Keep your torso still and your ribs down.",
      "Return slowly until your arms are straight."
    ],
    mistakes: ["Leaning back to finish", "Shrugging the shoulders", "Using a band too heavy for control"]
  },
  {
    id: "band-pull-aparts",
    name: "Band pull-aparts",
    pattern: "Horizontal pull",
    equipment: "band",
    kind: "band",
    level: "beginner",
    muscles: { primary: ["shoulders"], secondary: ["back"] },
    variations: ["band-face-pulls", "cable-face-pulls", "rear-delt-fly", "reverse-pec-deck"],
    setup: "Hold a light band at shoulder height with straight arms, hands about shoulder-width.",
    cues: [
      "Keep your ribs down and shoulders away from your ears.",
      "Pull the band apart by squeezing your shoulder blades, not by arching your back.",
      "Return slowly and keep tension in the band the whole set."
    ],
    mistakes: ["Shrugging the shoulders", "Bending the elbows to cheat", "Using a band so heavy that you lean back"]
  },
  {
    id: "band-face-pulls",
    name: "Band face pulls",
    pattern: "Horizontal pull",
    equipment: "band",
    kind: "band",
    level: "beginner",
    muscles: { primary: ["shoulders"], secondary: ["back"] },
    variations: ["cable-face-pulls", "band-pull-aparts", "rear-delt-fly", "reverse-pec-deck"],
    setup: "Anchor the band at face height and hold it with thumbs pointing back.",
    cues: [
      "Pull toward your forehead with your elbows high and wide.",
      "Squeeze your rear shoulders and hold for a beat.",
      "Return slowly instead of letting the band snap back."
    ],
    mistakes: ["Shrugging", "Letting the elbows drop", "Using an anchor that is too low"]
  },
  {
    id: "cable-face-pulls",
    name: "Cable face pulls",
    pattern: "Horizontal pull",
    equipment: "cable",
    kind: "weight",
    level: "beginner",
    muscles: { primary: ["shoulders"], secondary: ["back"] },
    variations: ["band-face-pulls", "band-pull-aparts", "rear-delt-fly", "reverse-pec-deck"],
    setup: "Set a rope at face height, step back to create tension, and hold the rope ends with thumbs pointing back.",
    cues: [
      "Pull the rope toward your forehead with your elbows high and wide.",
      "Squeeze your rear shoulders and hold for a beat.",
      "Return slowly under control."
    ],
    mistakes: ["Shrugging the shoulders", "Letting the elbows drop", "Leaning back to pull the weight"]
  },
  {
    id: "rear-delt-fly",
    name: "Rear delt fly",
    pattern: "Shoulders",
    equipment: "dumbbell",
    kind: "weight",
    level: "beginner",
    muscles: { primary: ["shoulders"], secondary: ["back"] },
    variations: ["reverse-pec-deck", "cable-face-pulls", "band-pull-aparts", "band-face-pulls"],
    setup: "Hinge forward at the hips with a flat back, dumbbells hanging below your shoulders and palms facing each other.",
    cues: [
      "Lift the dumbbells out to the sides with a slight bend in the elbows.",
      "Lead with your elbows and keep your torso still.",
      "Lower slowly until your arms hang below your shoulders."
    ],
    mistakes: ["Swinging the weights up", "Shrugging the shoulders", "Rounding the back to lift higher"]
  },
  {
    id: "reverse-pec-deck",
    name: "Reverse pec deck",
    pattern: "Shoulders",
    equipment: "machine",
    kind: "weight",
    level: "beginner",
    muscles: { primary: ["shoulders"], secondary: ["back"] },
    variations: ["rear-delt-fly", "cable-face-pulls", "band-pull-aparts", "band-face-pulls"],
    setup: "Sit facing the pad with your chest against it and the handles at shoulder height.",
    cues: [
      "Lead with your elbows and open your arms out to the sides.",
      "Squeeze your shoulder blades together at the end of the move.",
      "Return slowly without letting the weight stack clank."
    ],
    mistakes: ["Using momentum from the torso", "Pulling with the hands instead of the elbows", "Setting the seat too low for your shoulders"]
  },
  {
    id: "bicep-curl",
    name: "Bicep curl",
    aliases: ["Dumbbell curl"],
    pattern: "Arms",
    equipment: "dumbbell",
    kind: "weight",
    level: "beginner",
    muscles: { primary: ["biceps"], secondary: [] },
    variations: ["hammer-curl", "incline-db-curl", "cable-curl", "ez-bar-curl", "band-curl"],
    setup: "Stand tall with arms at your sides and elbows close to your ribs.",
    cues: [
      "Curl with your elbows fixed and wrists neutral.",
      "Squeeze at the top without leaning backward.",
      "Lower slowly to a full stretch."
    ],
    mistakes: ["Swinging the torso", "Letting the elbows drift forward", "Dropping the weight on the way down"]
  },
  {
    id: "hammer-curl",
    name: "Hammer curl",
    pattern: "Arms",
    equipment: "dumbbell",
    kind: "weight",
    level: "beginner",
    muscles: { primary: ["biceps"], secondary: [] },
    variations: ["bicep-curl", "cable-curl", "band-curl", "incline-db-curl"],
    setup: "Stand tall holding dumbbells at your sides with palms facing each other.",
    cues: [
      "Keep your elbows close to your ribs and your wrists neutral.",
      "Curl the weights up without swinging your torso.",
      "Lower slowly until your arms are straight."
    ],
    mistakes: ["Swinging the torso", "Letting the elbows drift forward", "Rotating the wrists during the curl"]
  },
  {
    id: "incline-db-curl",
    name: "Incline dumbbell curl",
    pattern: "Arms",
    equipment: "dumbbell",
    kind: "weight",
    level: "intermediate",
    muscles: { primary: ["biceps"], secondary: [] },
    variations: ["bicep-curl", "cable-curl", "preacher-curl", "hammer-curl"],
    setup: "Sit back on a bench set to a low incline with dumbbells hanging straight down by your sides.",
    cues: [
      "Keep your upper arms still and let the biceps stretch at the bottom.",
      "Curl without rocking your shoulders forward.",
      "Lower slowly to a full stretch."
    ],
    mistakes: ["Rolling the shoulders forward", "Swinging the weights up", "Dropping the weights at the bottom"]
  },
  {
    id: "cable-curl",
    name: "Cable curl",
    pattern: "Arms",
    equipment: "cable",
    kind: "weight",
    level: "beginner",
    muscles: { primary: ["biceps"], secondary: [] },
    variations: ["bicep-curl", "ez-bar-curl", "band-curl", "preacher-curl"],
    setup: "Stand facing a low cable with a straight bar or rope, elbows at your sides.",
    cues: [
      "Keep your elbows pinned to your sides.",
      "Curl the handle up and squeeze at the top.",
      "Lower slowly so the cable stays under control."
    ],
    mistakes: ["Leaning back to lift the weight", "Swinging the torso", "Letting the elbows drift forward"]
  },
  {
    id: "ez-bar-curl",
    name: "EZ-bar curl",
    pattern: "Arms",
    equipment: "barbell",
    kind: "weight",
    level: "beginner",
    muscles: { primary: ["biceps"], secondary: [] },
    variations: ["bicep-curl", "cable-curl", "band-curl", "hammer-curl"],
    setup: "Hold the EZ bar at the angled grips with arms at your sides and elbows close to your ribs.",
    cues: [
      "Curl the bar up with your elbows fixed.",
      "Keep your wrists in a comfortable, neutral position.",
      "Lower slowly to a full stretch."
    ],
    mistakes: ["Swinging the torso", "Letting the elbows drift forward", "Using too much weight"]
  },
  {
    id: "preacher-curl",
    name: "Preacher curl",
    pattern: "Arms",
    equipment: "machine",
    kind: "weight",
    level: "intermediate",
    muscles: { primary: ["biceps"], secondary: [] },
    variations: ["incline-db-curl", "cable-curl", "ez-bar-curl", "bicep-curl"],
    setup: "Sit at the preacher pad with your upper arms resting on it and your chest close to the pad.",
    cues: [
      "Curl with control and keep your upper arms on the pad.",
      "Stop just short of a hard lockout at the bottom.",
      "Lower slowly until your arms are nearly straight."
    ],
    mistakes: ["Lifting the elbows off the pad", "Bouncing the weight at the bottom", "Using a weight too heavy to control"]
  },
  {
    id: "band-curl",
    name: "Band curl",
    pattern: "Arms",
    equipment: "band",
    kind: "band",
    level: "beginner",
    muscles: { primary: ["biceps"], secondary: [] },
    variations: ["bicep-curl", "cable-curl", "hammer-curl", "ez-bar-curl"],
    setup: "Stand on the middle of the band with the handles at your sides and elbows close to your ribs.",
    cues: [
      "Curl your hands up while keeping your elbows still.",
      "Squeeze at the top without leaning back.",
      "Lower slowly to keep tension on the band."
    ],
    mistakes: ["Swinging the torso", "Letting the band slip off the feet", "Using a band that is too stiff to control"]
  }
];
