/* ============================================================================
 * 3D Lemonade Empire — Era 1 Flavor & Content Pack
 * (packs/lemonade-era1/content.js)
 * Witty SoCal customer barks, car-radio bulletins, crew banter, Chad taunts,
 * Citrus-Express box notes, rank quotes, and flavor twist copy.
 * ============================================================================ */
(function (root) {
  "use strict";

  var PACKS = (root.LE_PACKS = root.LE_PACKS || {});

  var content = {
    /* ---- 32 Funny SoCal Neighborhood Customer Names ---- */
    customerNames: [
      "Skater Brody",
      "HOA Brenda",
      "Surfer Kai",
      "Foodie Zane",
      "Aunt Linda",
      "Pickleball Pete",
      "Yoga Mom Tasha",
      "Lawn Guy Marco",
      "Sunset Sofia",
      "Cooler Craig",
      "E-Bike Ethan",
      "Avocado Aria",
      "Coach Ramirez",
      "Pool Guy Gary",
      "Influencer Lexi",
      "Uncle Rick",
      "Mailman Mo",
      "Tennis Dad Todd",
      "Citrus Cindy",
      "Sprinkler Steve",
      "Beach Bus Bri",
      "Lemon Lady Pat",
      "Grill Master Gus",
      "Zumba Rosa",
      "Scooter Scout",
      "Mini-Van Mandy",
      "Solar Sam",
      "Pastor Paul",
      "Chalk Art Chloe",
      "Dog Walker Drew",
      "Taco Tuesday Tina",
      "Retired Ray"
    ],

    /* ---- Customer Speech-Bubble Barks by Archetype ---- */
    customerBarks: {
      jogger: {
        love: [
          "Brain freeze! Best finish line ever!",
          "That ice just saved my 5K!",
          "Perfect chill! Keep the change!",
          "Hydration hero! I'm telling the run club!",
          "Post-run perfection! Big tip incoming!"
        ],
        ok: [
          "Cold enough. Solid pit stop!",
          "Nice and crisp, thanks!",
          "Good hydration, no complaints!",
          "Refreshing! Back to mile three."
        ],
        sour: [
          "Whoa, way too sweet! Leg cramp!",
          "Is that wasp flavor?! Hard pass!",
          "Pucker city! My pace just died!",
          "Tastes like warm regret!"
        ],
        pricey: [
          "Four bucks for a jog cup? Ouch!",
          "I run for free, you know!",
          "My gym membership costs less!",
          "Too steep! I'll just sweat it out."
        ],
        defect: [
          "I'm jogging straight to Chad's!",
          "Chad's stand has a water mist!",
          "My cool-down awaits across the street!",
          "Even Chad's shade is looking fine!"
        ]
      },

      grandma: {
        love: [
          "Oh, sweetheart! Just like my recipe!",
          "Sweet enough to make me dance!",
          "Here's a crisp twenty, dear!",
          "I'm telling the bridge club!",
          "Liquid sunshine! Bless your heart!"
        ],
        ok: [
          "Very nice, dear. Very nice.",
          "Sweet enough for these old bones.",
          "I'll take another tomorrow!",
          "Lovely pour, sweetheart."
        ],
        sour: [
          "Oh my stars, too tart for me!",
          "Did a bee make this, dear?",
          "My dentures just puckered!",
          "Sweetie, that needs more sugar."
        ],
        pricey: [
          "In my day, it was a nickel!",
          "Highway robbery, dear!",
          "I'll stick to tap water, thanks.",
          "That price needs a coupon!"
        ],
        defect: [
          "Chad's grandson calls me 'ma'am'!",
          "I'm taking my bunco money to Chad!",
          "Across the street I go, dear!",
          "Chad offered me a free cookie!"
        ]
      },

      surfer: {
        love: [
          "Dude, that twist is totally tubular!",
          "Gnarly flavor! Hang loose, dude!",
          "That's some righteous lemonade, bro!",
          "Waves of flavor! Keep the tip!",
          "Best vibes on the cul-de-sac!"
        ],
        ok: [
          "Solid sip, dude. Real chill.",
          "Yeah, that's pretty groovy.",
          "Nice twist. I'd ride that wave.",
          "Refreshing, man. Keep it cool."
        ],
        sour: [
          "Whoa, that's a wipeout, dude!",
          "Did a wasp just drop in? Gross!",
          "My face is stuck like this, bro!",
          "That wave crashed hard. No thanks."
        ],
        pricey: [
          "Whoa, my surf wax costs less!",
          "Too pricey for my board shorts!",
          "Dude, that's steep like a cliff!",
          "I'll catch a cheaper wave, man."
        ],
        defect: [
          "Chad's got a boombox, dude!",
          "I'm paddling over to Mega-Ade.",
          "Chad's blasting surf tunes!",
          "Later, dude. Chad's got shade."
        ]
      },

      critic: {
        love: [
          "Five stars! Perfectly balanced!",
          "Exquisite! The exact tart-sweet ratio!",
          "This belongs on my blog's cover!",
          "A masterclass in citrus! Bravo!",
          "Flawless pour! Generous tip!"
        ],
        ok: [
          "Respectable. Three-and-a-half stars.",
          "Pleasant, though not transcendent.",
          "Solid effort, decent balance.",
          "I've had worse. I've had better."
        ],
        sour: [
          "One star! This is a pucker crime!",
          "A wasp note? Bold choice. Gross.",
          "My palate weeps! Utterly imbalanced!",
          "I'm drafting a scathing blog post!"
        ],
        pricey: [
          "This isn't a Michelin star, friend!",
          "Outrageous markup for a paper cup!",
          "My readers will hear of this price!",
          "I don't expense driveway lemonade!"
        ],
        defect: [
          "I'm reviewing Chad's Mega-Ade instead!",
          "Chad's line has better ambiance!",
          "Goodbye! My followers await Chad!",
          "I'll give Chad the five-star scoop!"
        ]
      },

      kid: {
        love: [
          "Whoa! This is the best ever!",
          "I'm telling my whole class!",
          "Extra tip from my piggy bank!",
          "Brain freeze! Worth it, dude!",
          "You're the lemonade GOAT!"
        ],
        ok: [
          "Pretty good! Can I get a straw?",
          "Yum! Tastes like summer.",
          "Cool! I'll be back after recess.",
          "Nice! Better than the fountain."
        ],
        sour: [
          "Ew! My tongue is stuck!",
          "Gross, is there a bug in here?!",
          "Blegh! Too sour, no thanks!",
          "This tastes like my socks!"
        ],
        pricey: [
          "I only have a shiny quarter!",
          "Aw man, my allowance is gone!",
          "That's like a whole week's pay!",
          "Too much! I'll buy a gumball."
        ],
        defect: [
          "Chad has free stickers over there!",
          "I'm going to Chad's lemonade!",
          "Chad's little brother has candy!",
          "Bye! Chad's giving out hi-fives!"
        ]
      },

      commuter: {
        love: [
          "Worth every penny! Best detour ever!",
          "Better than my iced coffee, honestly!",
          "Traffic just became bearable!",
          "Keeping the change, road warrior!",
          "That's a five-star pit stop!"
        ],
        ok: [
          "Solid cup for the road, thanks!",
          "Nice! Hits the spot before work.",
          "Quick, cold, and decent.",
          "Good stuff. Gotta beat the 405."
        ],
        sour: [
          "Ugh, that's sour as gridlock!",
          "Did a wasp land in my cup?!",
          "This ruined my commute, pal!",
          "My taste buds just filed a complaint!"
        ],
        pricey: [
          "Gas is cheaper than this cup!",
          "I'll grab drive-thru for less!",
          "Highway robbery at the curb!",
          "Too rich for my commute budget!"
        ],
        defect: [
          "Chad's drive-thru has a smile!",
          "Across the street is faster!",
          "I'll take my chances with Chad!",
          "Chad's Mega-Ade accepts cards!"
        ]
      }
    },

    /* ---- 10-Second Advance Car-Radio Bulletins ---- */
    radioBulletins: {
      heatwave: [
        "Orange County heat advisory — ice melting fast!",
        "Heatwave rolling in! Crowds double, ice fades!",
        "Triple-digit temps on Citrus Ct — grab ice!",
        "Sunny with a chance of melted ice! Stay cool!"
      ],
      rush: [
        "Little League just let out on Citrus Ave!",
        "Noon rush heading to the cul-de-sac in 10!",
        "School bell rang! Hungry kids inbound!",
        "Traffic jam on Palm Ct — thirsty crowd!"
      ],
      priceWar: [
        "Chad dropped prices to 50¢ and cranked the bass!",
        "Mega-Ade price war! Chad's undercutting again!",
        "Chad's 50¢ cups are stealing the spotlight!",
        "Price war alert! Chad's blasting his boombox!"
      ],
      criticIncoming: [
        "Spotted: local food blogger walking down Palm Ct!",
        "Food critic incoming! Dial balance to exact 3!",
        "Blogger alert! One star is one click away!",
        "Critic on Citrus Ct — perfect pour gets x5 tips!"
      ],
      showdown: [
        "BLOCK PARTY SHOWDOWN! Outsell Chad 2-to-1!",
        "Sunset showdown! Beat Chad two cups to one!",
        "Showdown time! Crush Chad in the final countdown!",
        "Three minutes to crush Chad's Mega-Ade! Pour!"
      ]
    },

    /* ---- Crew Helper Banter (mia, dex, hal) ---- */
    crewLines: {
      mia: {
        work: [
          "I'm telling Mom you pay me in stickers.",
          "Poured five cups! Sticker jar, please!",
          "I'm basically the CEO of pouring now.",
          "My wrist is sore. Snack break soon?",
          "These ice cubes fear my tiny hands!"
        ],
        tired: [
          "Phew! My pour arm needs a high-five!",
          "I'm running on fumes and lemon peels!",
          "High-five me or I'm unionizing!"
        ],
        refreshed: [
          "High-five power! Back to pouring!",
          "Stickers acquired! Let's go!",
          "Refreshed! Watch me pour like a pro!"
        ]
      },

      dex: {
        work: [
          "Boxes don't haul themselves, dude.",
          "Skateboard delivery! Express lane!",
          "I got the heavy one. Easy money!",
          "Bolts tightened! Where's the next box?",
          "My wagon's got turbo wheels today!"
        ],
        tired: [
          "Dude, my arms are noodles!",
          "This box weighs more than me!",
          "Need a high-five recharge over here!"
        ],
        refreshed: [
          "Whoa, high-five turbo! Let's roll!",
          "Back in business! Box incoming!",
          "Fresh arms! I can haul anything!"
        ]
      },

      hal: {
        work: [
          "Chad's dad cheated at bocce.",
          "Squeezing lemons keeps me spry!",
          "One swat with the Sunday paper!",
          "Back in '74, lemons were bigger.",
          "Pitcher's full! Hold my prune juice."
        ],
        tired: [
          "These old elbows need a high-five!",
          "Time for a lemonade recharge, kid!",
          "My newspaper arm is fading fast!"
        ],
        refreshed: [
          "Now THAT's a firm handshake!",
          "Recharged! Wasp season is over!",
          "Back to squeezing like a champ!"
        ]
      }
    },

    /* ---- Chad's Mega-Ade Rival Lines ---- */
    chadLines: {
      taunt: [
        "Nice cardboard stand, champ.",
        "Mega-Ade: now with actual bass!",
        "My dad owns a juice distributor.",
        "Careful, don't spill on your sign!",
        "Our cups are 50¢ and twice as loud!",
        "Step it up, driveway amateur!"
      ],
      flyerRip: [
        "MOM!",
        "Hey! That took forty crayons!",
        "I'm telling Chad you're a bully!",
        "Fine! I'll staple them higher!"
      ],
      losing: [
        "Hey! Who inflated that giant lemon?!",
        "No, no, no! Turn off the bass!",
        "Dad! The line is leaving! DAD!",
        "That lemon is staring into my soul!"
      ],
      defeat: [
        "Noooo! My Mega-Ade empire!",
        "Take the keys! Take the boombox too!",
        "I'm telling my dad... right after I cry."
      ]
    },

    /* ---- Citrus-Express Box Labels & Delivery Notes ---- */
    deliveryNotes: [
      "CITRUS-EXPRESS: FRAGILE — Giant Lemon inside!",
      "This side up. That side up. Every side up!",
      "Do NOT shake: bolts might get feisty!",
      "Box #7: Open for instant lemon power!",
      "Handle with care — or roll me to the curb!",
      "CITRUS-EXPRESS: If deflated, call Mom!",
      "Warning: Contents cause extreme lemon envy!",
      "Delivered by a van that smells like limes!"
    ],

    /* ---- Prestige Rank Celebratory Subtitles ---- */
    rankQuotes: {
      rookie: "First cup poured — the sidewalk is yours!",
      boss: "The whole block knows your name now!",
      king: "Chad's nervous, and he should be!",
      mogul: "A citrus dynasty built in flip-flops!"
    },

    /* ---- Flavor Twist Copy ---- */
    twistCopy: {
      none: {
        name: "Classic Citrus",
        tagline: "Sunshine in a cup — the original block favorite.",
        flavorNote: "Bright, tart, and ice-cold."
      },
      mint: {
        name: "Garden Mint",
        tagline: "Fresh-picked cool — surfers line up for this one!",
        flavorNote: "Crisp mint leaf meets sunny citrus."
      },
      strawberry: {
        name: "Sunset Berry",
        tagline: "Sweet berry glow that turns tips up a notch!",
        flavorNote: "Ripe strawberries with a rosy finish."
      },
      chili: {
        name: "SoCal Chili-Lime",
        tagline: "A spicy kick with serious fiesta energy!",
        flavorNote: "Smoky chili heat chased by lime zest."
      }
    }
  };

  root.LE_PACKS.lemonadeEra1Content = content;
  if (root.LE_PACKS.lemonadeEra1) {
    root.LE_PACKS.lemonadeEra1.content = content;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = content;
  }
})(typeof window !== "undefined" ? window : globalThis);
