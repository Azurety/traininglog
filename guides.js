// Exercise form guides. Keyed by the exact exercise names used in plan.js.
// Keep the cues short and practical. Edit freely. This is general guidance,
// not a substitute for a coach, and it should never be used through pain.

const GUIDES = {
  "Band pull-aparts": {
    pattern: "Upper back · band",
    setup: "Hold a light band at shoulder height with straight arms, hands about shoulder-width.",
    cues: [
      "Keep your ribs down and shoulders away from your ears.",
      "Pull the band apart by squeezing your shoulder blades, not by arching your back.",
      "Return slowly and keep tension in the band the whole set."
    ],
    mistakes: ["Shrugging the shoulders", "Bending the elbows to cheat", "Using a band so heavy that you lean back"]
  },

  "Band overhead press": {
    pattern: "Vertical push · band",
    setup: "Stand on the middle of the band, handles at shoulder height, ribs stacked over hips.",
    cues: [
      "Brace your trunk, then press up and slightly forward.",
      "Let your shoulder blades rotate upward at the top.",
      "Lower under control until your hands are back at shoulder height."
    ],
    mistakes: ["Leaning back to finish the press", "Flaring the ribs", "Pressing behind your head"]
  },

  "Band lateral raises": {
    pattern: "Shoulders · band",
    setup: "Stand on the band, handles at your sides, elbows slightly bent.",
    cues: [
      "Lead with your elbows and raise to about shoulder height.",
      "Keep wrists neutral and traps relaxed.",
      "Lower slowly instead of letting the band pull you down."
    ],
    mistakes: ["Swinging the arms", "Shrugging at the top", "Raising well above shoulder height"]
  },

  "Push-ups": {
    pattern: "Horizontal push · bodyweight",
    setup: "Hands slightly wider than shoulders, body in one straight line from head to heels.",
    cues: [
      "Brace your abs and squeeze your glutes before you move.",
      "Lower until your chest is between your hands, elbows around 45 degrees.",
      "Push the floor away and finish tall without letting the hips sag."
    ],
    mistakes: ["Hips sagging", "Elbows flared straight out to 90 degrees", "Dropping the head toward the floor first"]
  },

  "Band glute bridges": {
    pattern: "Glutes · band",
    setup: "Lie on your back with the band just above your knees, feet flat and close to your hips.",
    cues: [
      "Push through your heels and lift your hips until your body is straight.",
      "Push your knees gently out against the band.",
      "Squeeze your glutes at the top, then lower slowly."
    ],
    mistakes: ["Arching the lower back instead of using the glutes", "Pushing through the toes", "Bouncing the reps"]
  },

  "Dead bugs": {
    pattern: "Core · control",
    setup: "Lie on your back, arms up, knees bent 90 degrees over your hips.",
    cues: [
      "Press your lower back gently into the floor.",
      "Lower opposite arm and leg without letting the back lift.",
      "Exhale as you extend, then return with control."
    ],
    mistakes: ["Lower back coming off the floor", "Rushing the reps", "Holding your breath"]
  },

  "Side plank": {
    pattern: "Core · anti-rotation",
    setup: "Lie on your side with your elbow under your shoulder and feet stacked.",
    cues: [
      "Lift your hips until your body is one straight line.",
      "Press your forearm into the floor and reach the top arm up.",
      "Breathe steadily and stop the set before the hips drop."
    ],
    mistakes: ["Hips sagging", "Leaning forward", "Letting the neck collapse"]
  },

  "Back squat": {
    pattern: "Squat · barbell",
    setup: "Bar on your upper back, feet about shoulder-width, toes turned slightly out.",
    cues: [
      "Brace before you unrack and keep pressure through the middle of your foot.",
      "Sit down between your hips while your knees track over your toes.",
      "Drive up with your chest and hips rising together."
    ],
    mistakes: ["Knees caving inward", "Heels lifting off the floor", "Letting the chest drop into a good-morning"]
  },

  "Romanian deadlift": {
    pattern: "Hinge · hamstrings",
    setup: "Stand tall with the bar at your thighs, soft knees, feet hip-width.",
    cues: [
      "Push your hips back while the bar stays close to your legs.",
      "Keep your spine long and your lats engaged.",
      "Stop when your hamstrings stretch, then squeeze your glutes to stand."
    ],
    mistakes: ["Rounding the back", "Turning it into a squat", "Letting the bar drift away from the legs"]
  },

  "Leg press": {
    pattern: "Squat · machine",
    setup: "Back and hips flat against the pad, feet about shoulder-width on the platform.",
    cues: [
      "Lower until your knees are near 90 degrees without your hips curling off the pad.",
      "Keep your knees tracking over your toes.",
      "Press through your whole foot and avoid slamming the knees into lockout."
    ],
    mistakes: ["Hips curling off the pad", "Knees caving in", "Bouncing out of the bottom"]
  },

  "Leg curl": {
    pattern: "Hamstrings · machine",
    setup: "Set the pad just above your heels and line your knees up with the machine pivot.",
    cues: [
      "Curl your heels toward your glutes with control.",
      "Keep your hips pinned down against the pad.",
      "Lower slowly to a full stretch instead of letting the weight drop."
    ],
    mistakes: ["Hips lifting", "Swinging the weight up", "Stopping halfway through the range"]
  },

  "Calf raises": {
    pattern: "Calves",
    setup: "Put the balls of your feet on an edge with your heels free and knees soft.",
    cues: [
      "Drop your heels for a full stretch.",
      "Rise onto your toes and pause at the top.",
      "Keep your ankles straight instead of rolling outward."
    ],
    mistakes: ["Bouncing out of the stretch", "Using a tiny range of motion", "Bending the knees to cheat the weight up"]
  },

  "Back extension": {
    pattern: "Hinge · lower back",
    setup: "Set the pad just below your hips with your feet secured.",
    cues: [
      "Hinge from the hips and lower with a long spine.",
      "Squeeze your glutes to return until your body is straight.",
      "Stop at neutral rather than arching past it."
    ],
    mistakes: ["Overarching at the top", "Rounding on the way down", "Using momentum instead of the glutes"]
  },

  "Cable crunch": {
    pattern: "Core · flexion",
    setup: "Kneel facing the cable with the rope beside your head and your hips tall.",
    cues: [
      "Curl your ribs toward your pelvis and round your upper back.",
      "Keep your hips still; the movement comes from your abs.",
      "Exhale as you crunch and return under control."
    ],
    mistakes: ["Pulling with the arms", "Hinging at the hips", "Going so heavy that the abs stop working"]
  },

  "Bench press": {
    pattern: "Horizontal push · barbell",
    setup: "Feet planted, shoulder blades pulled back and down, grip just outside shoulder-width.",
    cues: [
      "Unrack with straight wrists and the bar over your mid-chest.",
      "Lower to your lower chest with elbows around 45 to 60 degrees from your body.",
      "Press up and slightly back while keeping the shoulders set."
    ],
    mistakes: ["Bouncing the bar off the chest", "Flaring the elbows straight out", "Lifting the hips off the bench"]
  },

  "Lat pulldown": {
    pattern: "Vertical pull · machine",
    setup: "Thighs under the pad, grip slightly wider than shoulder-width.",
    cues: [
      "Start by pulling your shoulder blades down.",
      "Bring the bar to your upper chest with your elbows moving down and back.",
      "Return slowly until your arms are straight and you feel a full stretch."
    ],
    mistakes: ["Leaning far back and rowing the weight", "Pulling behind the neck", "Using momentum from the torso"]
  },

  "Incline bench press": {
    pattern: "Horizontal push · incline",
    setup: "Set the bench around 30 to 45 degrees, feet planted, shoulder blades set.",
    cues: [
      "Lower the bar to your upper chest with elbows slightly tucked.",
      "Keep your wrists stacked over your elbows.",
      "Press up without losing your shoulder position."
    ],
    mistakes: ["Setting the bench too steep", "Letting the bar drift toward the neck", "Hips lifting off the bench"]
  },

  "Seated cable row": {
    pattern: "Horizontal pull · cable",
    setup: "Feet braced, knees soft, torso tall, arms extended.",
    cues: [
      "Pull your elbows back and squeeze your shoulder blades together.",
      "Keep your torso still; don't rock for momentum.",
      "Return until your arms are straight and your shoulders are controlled."
    ],
    mistakes: ["Leaning back at the finish", "Shrugging the shoulders", "Yanking with the lower back"]
  },

  "Bicep curl": {
    pattern: "Arms · biceps",
    setup: "Stand tall with arms at your sides and elbows close to your ribs.",
    cues: [
      "Curl with your elbows fixed and wrists neutral.",
      "Squeeze at the top without leaning backward.",
      "Lower slowly to a full stretch."
    ],
    mistakes: ["Swinging the torso", "Letting the elbows drift forward", "Dropping the weight on the way down"]
  },

  "Tricep pushdown": {
    pattern: "Arms · triceps",
    setup: "Elbows at your sides, slight forward lean, attachment around chest height.",
    cues: [
      "Keep your upper arms still and press the handle down.",
      "Lock out without shrugging your shoulders.",
      "Return until your forearms are near 90 degrees."
    ],
    mistakes: ["Elbows flaring out", "Leaning your body weight onto the stack", "Using short, partial reps"]
  },

  "Band face pulls": {
    pattern: "Upper back · band",
    setup: "Anchor the band at face height and hold it with thumbs pointing back.",
    cues: [
      "Pull toward your forehead with your elbows high and wide.",
      "Squeeze your rear shoulders and hold for a beat.",
      "Return slowly instead of letting the band snap back."
    ],
    mistakes: ["Shrugging", "Letting the elbows drop", "Using an anchor that is too low"]
  },

  "Band lateral walks": {
    pattern: "Glutes · band",
    setup: "Place the band just above your knees or around your ankles and sit into a quarter-squat.",
    cues: [
      "Keep your knees pushed out and your toes pointing forward.",
      "Step sideways with control instead of dragging the feet.",
      "Stay low for the whole set."
    ],
    mistakes: ["Standing too tall", "Letting the feet click together", "Leaning away from the direction of the step"]
  },

  "Hip flexor stretch": {
    pattern: "Mobility · hips",
    setup: "Half-kneel with your back knee under your hip and your front foot flat.",
    cues: [
      "Tuck your pelvis under and squeeze the rear glute.",
      "Shift forward gently until you feel a stretch at the front of the hip.",
      "Breathe and hold without arching your lower back."
    ],
    mistakes: ["Arching the back", "Letting the front knee cave in", "Bouncing into the stretch"]
  },

  "Hamstring stretch": {
    pattern: "Mobility · hamstrings",
    setup: "Sit or stand with one leg extended and hinge from the hips.",
    cues: [
      "Keep your spine long and your knee softly straight.",
      "Hinge until you feel a stretch in the hamstring.",
      "Breathe into the stretch instead of bouncing."
    ],
    mistakes: ["Rounding the back to reach further", "Locking the knee hard", "Pushing into pain"]
  },

  "Thoracic rotations": {
    pattern: "Mobility · upper back",
    setup: "Half-kneel or lie on your side with your arms crossed or your hands behind your head.",
    cues: [
      "Rotate from your upper back while your hips stay facing forward.",
      "Follow your hand with your eyes.",
      "Move slowly through a comfortable range."
    ],
    mistakes: ["Twisting from the lower back", "Rushing the reps", "Forcing past a comfortable range"]
  },

  "Deadlift": {
    pattern: "Hinge · barbell",
    setup: "Bar over your mid-foot, hips back, shins close to the bar, lats tight.",
    cues: [
      "Brace, take the slack out of the bar, then push the floor away.",
      "Keep the bar close and your spine long.",
      "Finish by standing tall, not by leaning back."
    ],
    mistakes: ["Bar drifting forward", "Hips shooting up before the bar moves", "Rounding the back under load"]
  },

  "Incline dumbbell press": {
    pattern: "Horizontal push · dumbbells",
    setup: "Bench around 30 to 45 degrees, dumbbells at your upper chest, shoulder blades set.",
    cues: [
      "Press up and slightly together.",
      "Keep your elbows under your wrists.",
      "Lower with control to a comfortable stretch."
    ],
    mistakes: ["Banging the dumbbells together", "Flaring the elbows", "Arching off the bench"]
  },

  "One-arm dumbbell row": {
    pattern: "Horizontal pull · dumbbell",
    setup: "Hand and knee on the bench, back flat, dumbbell hanging under your shoulder.",
    cues: [
      "Pull your elbow toward your hip while keeping your torso square.",
      "Squeeze your shoulder blade at the top.",
      "Lower to a full stretch without twisting."
    ],
    mistakes: ["Rotating the torso", "Shrugging the weight up", "Yanking with momentum"]
  },

  "Reverse lunge": {
    pattern: "Lunge · legs",
    setup: "Stand tall, step one foot back, and keep the front foot flat.",
    cues: [
      "Lower your back knee toward the floor and keep the front shin near vertical.",
      "Keep your hips square and your torso tall.",
      "Push through the front foot to stand."
    ],
    mistakes: ["Front knee caving inward", "Stepping too narrow", "Leaning forward over the front leg"]
  },

  "Rower/bike intervals": {
    pattern: "Conditioning",
    setup: "Set the resistance so the hard efforts are repeatable for the whole session.",
    cues: [
      "Warm up for 3 to 5 minutes before the first hard effort.",
      "On the rower, drive with the legs, then swing, then pull.",
      "Keep the easy intervals genuinely easy."
    ],
    mistakes: ["Sprinting the first interval", "Rounding the back on the rower", "Skipping the warm-up"]
  },

  "Goblet squat": {
    pattern: "Squat · dumbbell",
    setup: "Hold a dumbbell or kettlebell at your chest with feet about shoulder-width.",
    cues: [
      "Brace and sit down between your hips.",
      "Keep your chest tall and your elbows inside your knees.",
      "Drive through the middle of your foot to stand."
    ],
    mistakes: ["Heels lifting", "Knees caving in", "Dropping too fast"]
  },

  "Pull-ups": {
    pattern: "Vertical pull · bodyweight",
    setup: "Hang from the bar with an overhand grip and your shoulders active.",
    cues: [
      "Pull your shoulder blades down first.",
      "Drive your elbows toward your ribs and bring your chest toward the bar.",
      "Lower to a full hang with control."
    ],
    mistakes: ["Swinging for momentum", "Stopping halfway", "Shrugging at the top"]
  },

  "Trap-bar deadlift": {
    pattern: "Hinge · trap bar",
    setup: "Stand inside the trap bar with the handles beside your hips and feet hip-width.",
    cues: [
      "Brace and push the floor away.",
      "Keep your chest up and the bar path vertical.",
      "Stand tall, then hinge to lower the bar."
    ],
    mistakes: ["Jerking the bar off the floor", "Rounding the back", "Dropping the bar instead of lowering it"]
  },

  "Dumbbell press": {
    pattern: "Vertical push · dumbbells",
    setup: "Sit or stand with dumbbells at shoulder height and wrists stacked.",
    cues: [
      "Press up and slightly in.",
      "Keep your ribs down and your core braced.",
      "Lower to shoulder height with control."
    ],
    mistakes: ["Leaning back", "Elbows flaring out", "Banging the weights together"]
  },

  "Jump rope": {
    pattern: "Conditioning · rope",
    setup: "Set the rope length around armpit height, elbows close to your sides.",
    cues: [
      "Turn the rope with your wrists, not your whole arms.",
      "Jump only 2 to 3 cm and land softly on the balls of your feet.",
      "Keep a steady rhythm and relax your shoulders."
    ],
    mistakes: ["Jumping too high", "Swinging the arms wide", "Landing flat-footed"]
  }
};
