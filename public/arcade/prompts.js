// Each prompt has three valid house answers for solo games.
const themedRounds = [
  ['BAT', 'Worst first date', 'Brought A Trombone', 'Burped At Toasts', 'Bailed After Tapas'],
  ['MOP', 'Office gossip', 'Manager Owns Pigeons', 'Microwave Only Purrs', 'Marketing Ordered Ponies'],
  ['PIG', 'Airport announcement', 'Pilot Is Grounded', 'Passport Inspector Giggling', 'Plane Ignores Gravity'],
  ['HAM', 'Kitchen disasters', 'Hummus Ate Microwave', 'Hamster Ate Meatloaf', 'Honey Attracts Moose'],
  ['SIP', 'Superhero excuses', 'Suit Is Polyester', 'Superpowers In Processing', 'Sidekick In Paris'],
  ['LOG', 'Campfire stories', 'Lake Oozes Glitter', 'Loon Outwits Ghost', 'Lurking Owls Giggle'],
  ['DESK', 'Office gossip', 'Dave Expensed Sushi Knives', 'Donna Emails Secret Koalas', 'Director Evicts Sandwich King'],
  ['CAMP', 'Campfire stories', 'Chipmunks Ate My Pancakes', 'Coyote Accidentally Married Possum', 'Cabin Attic Manufactures Puppets'],
  ['TRAY', 'Kitchen disasters', 'Turkey Really Ate Yeast', 'Toast Requires Adult Yodeling', 'Tongs Refuse All Yams'],
  ['LATE', 'Worst first date', 'Left After Tarot Exhibition', 'Lobster Attacked The Escort', 'Lost At The Exit'],
  ['CAPE', 'Superhero excuses', 'Cape At Penguin Exhibit', 'Crime Apparently Pays Enough', 'Cat Ate Protective Eyewear'],
  ['GATE', 'Airport announcement', 'Gate Agent Temporarily Evaporated', 'Geese Are Taking Economy', 'Groundstaff Auctioning Tropical Escapes'],
  ['CHAIR', 'Office gossip', 'CEO Hired An Imaginary Receptionist', 'Coffee Has Acquired Investor Relations', 'Cubicle Hamster Approves International Reimbursements'],
  ['BURNT', 'Kitchen disasters', 'Blender Unleashes Really Nasty Tornado', 'Baking Usually Requires Normal Temperatures', 'Broiler Unexpectedly Roasts Nearby Trousers'],
  ['CABIN', 'Campfire stories', 'Canoe Ate Both Identical Neighbors', 'Campers Awaken Bears In Nightshirts', 'Coyotes Arrange Bingo In November'],
  ['DATES', 'Worst first date', 'Dad Arrived To Evaluate Suitors', 'Discussed Antiques Through Entire Supper', 'Dinner Arrived Then Everyone Sneezed'],
  ['PILOT', 'Airport announcement', 'Penguin In Luggage Orders Taxi', 'Pilot Is Learning On TikTok', 'Plane Is Literally Only Trampolines'],
  ['SAVES', 'Superhero excuses', 'Sorry All Vehicles Exploded Sunday', 'Sidekick Accidentally Vaporized Emergency Scooter', 'Suit Alterations Voided Entire Superpower']
];
