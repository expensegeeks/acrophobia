globalThis.AcroMatch = (() => {
  const levels = {
    Rookie:[3,3,4,3], Classic:[3,4,5,4], Expert:[4,5,6,5], Legend:[5,6,7,7]
  };
  // Subject and object groups keep bot entries on topic at every letter count.
  const packs = {
    '90s Nostalgia':['Kids Keyboardists Knitters','Teens Teachers Twins','Pagers Pogs Polaroids','Cassettes CDs Cartoons','recess'],
    'Sports':['Fans Forwards Fighters','Runners Referees Rookies','Medals Mascots Mouthguards','Tickets Trophies Trainers','halftime'],
    'Entertainment':['Actors Artists Agents','Dancers Directors DJs','Scripts Sequels Scenes','Cameras Costumes Credits','rehearsals'],
"Fintech": ["Founders Fintechs Freelancers", "Apps Auditors Analysts", "Wallets Waitlists Widgets", "Fees Forecasts Features", "launch"], "Payments": ["Merchants Managers Marketplaces", "Networks Neighbors Neobanks", "Refunds Receipts Rewards", "Tips Transfers Terminals", "checkout"], "Commercial banking": ["Bankers Borrowers Brokers", "Lenders Lawyers Landlords", "Deposits Documents Donuts", "Covenants Contracts Croissants", "underwriting"], "Treasury ops": ["Treasurers Traders Trainees", "Controllers Clerks Consultants", "Spreadsheets Statements Sweeps", "Balances Budgets Burritos", "cutoff"], "Startup pitches": ["Founders Fundraisers Friends", "Investors Interns Influencers", "Decks Demos Deadlines", "Runways Returns Roadmaps", "fundraising"], "Crypto culture": ["Miners Memers Moderators", "Traders Tourists Treasurers", "Tokens Tweets Tacos", "Wallets Whitepapers Whales", "minting"],
    'Worst first date':['Dates Dentists Dancers','Exes Escorts Elders','Trombones Tacos Tiaras','Roses Receipts Rings','restaurants'],
    'Office gossip':['Managers Marketers Mentors','Bosses Bankers Bookkeepers','Staplers Sandwiches Spreadsheets','Printers Pigeons Paychecks','meetings'],
    'Airport announcement':['Pilots Passengers Porters','Tourists Travelers Twins','Luggage Laptops Llamas','Passports Pretzels Pajamas','customs'],
    'Kitchen disasters':['Chefs Cooks Critics','Bakers Brothers Butchers','Waffles Walnuts Woks','Pancakes Peppers Potatoes','breakfast'],
    'Superhero excuses':['Heroes Henchmen Helpers','Villains Vigilantes Visitors','Capes Cameras Crowbars','Sidekicks Sandwiches Scooters','rehearsals'],
    'Campfire stories':['Campers Coyotes Cubs','Rangers Raccoons Rabbits','Lanterns Lighters Logs','Marshmallows Matches Maps','midnight'],
    'Alien encounters':['Martians Meteors Mechanics','Aliens Astronauts Astrologers','Telescopes Tacos Transmitters','Planets Passports Pyramids','moonrise'],
    'Locker room':['Coaches Catchers Captains','Referees Rookies Rivals','Trophies Towels Trainers','Whistles Wristbands Waffles','practice'],
    'Courtroom drama':['Judges Jurors Journalists','Witnesses Writers Wardens','Evidence Envelopes Earrings','Briefcases Biscuits Blueprints','recess'],
    'Haunted hotel':['Ghosts Guests Goblins','Porters Phantoms Pirates','Suitcases Slippers Skeletons','Pillows Portraits Pianos','checkout'],
    'Pirate radio':['Pirates Parrots Producers','Captains Callers Castaways','Records Receivers Radios','Microphones Messages Mixtapes','sunrise'],
    'Band rehearsal':['Drummers Dancers DJs','Singers Songwriters Saxophonists','Cymbals Cables Costumes','Tickets Trumpets Tambourines','soundcheck'],
    'Group chat':['Friends Flatmates Fans','Cousins Colleagues Classmates','Memes Messages Mistakes','Screenshots Secrets Stickers','bedtime'],
    'Medieval mayhem':['Knights Kings Knaves','Dragons Dukes Dwarves','Crowns Castles Crossbows','Swords Scrolls Spoons','jousts'],
    'Reality TV':['Contestants Critics Celebrities','Producers Players Presenters','Tiaras Trophies Tuxedos','Scripts Sandwiches Secrets','filming'],
    'Zoo escape':['Lemurs Lions Leopards','Penguins Pandas Peacocks','Keys Kites Kayaks','Bicycles Bananas Backpacks','feeding']
  };
  const scenes={
  "Fintech": [
    "What KYC really stands for",
    "A feature absolutely nobody asked for",
    "The wallet app’s first one-star review",
    "Your sponsor bank wants one small change",
    "The demo worked on the founder’s phone",
    "A subscription for canceling subscriptions",
    "Explain open banking to your landlord",
    "The AI budgeting app judges your lunch"
  ],
  "Payments": [
    "The fraud alert that ruined brunch",
    "The terminal asks for a tip at self-checkout",
    "A chargeback for the bouquet after the breakup",
    "The mystery merchant on your statement",
    "Your group splits a bill down to the cent",
    "The vending machine takes installments",
    "What ACH really stands for",
    "The payment went through twice"
  ],
  "Commercial banking": [
    "The strangest collateral ever offered",
    "The loan committee asks one last question",
    "Name the bank softball team",
    "The relationship manager forgot your name",
    "The borrower explains the boat",
    "The branch’s least popular giveaway",
    "The banker’s out-of-office reply",
    "Pitch a client dinner to the expense team"
  ],
  "Treasury ops": [
    "One penny out at month-end",
    "The wire cutoff was two minutes ago",
    "Name the spreadsheet running treasury",
    "Someone merged the wrong virtual accounts",
    "The CFO asks where the cash went",
    "The reconciliation team’s group chat",
    "A bank holiday nobody remembered",
    "The payment file is named FINAL_final"
  ],
  "Startup pitches": [
    "What MVP really stands for",
    "A pitch that starts with “Uber for”",
    "Explain the revenue slide with a straight face",
    "The investor asks about your moat",
    "The pivot nobody saw coming",
    "A founder pays rent in exposure",
    "The product demo needs a volunteer",
    "What the board cut from the pitch deck"
  ],
  "Crypto culture": [
    "The cold wallet went through the wash",
    "Name a coin backed by leftovers",
    "The group chat explains the dip",
    "The DAO votes on lunch",
    "The whitepaper is one sentence long",
    "The hardware wallet’s hiding place",
    "A token with one extremely specific use",
    "The exchange mascot resigns"
  ]
};
  const signatures={
  "What KYC really stands for": [
    "Know Your Croissant",
    "Keep Yesterday’s Cash",
    "Kindly Yield Collateral"
  ],
  "What ACH really stands for": [
    "Avocado Credit Hold",
    "Another Coffee Hold",
    "Another Checkout Headache"
  ],
  "What MVP really stands for": [
    "Mostly Vaporware, Probably",
    "Minimum Viable PowerPoint",
    "Mom Validated Product"
  ]
};
  const rounds=[2,3,5,7], seconds=[20,30,45,60,90];
  function settings(input={}) {
    const valid=(list,value,fallback)=>list.includes(value)?value:fallback;
    return {level:valid(Object.keys(levels),input?.level,'Classic'),pack:valid(['Mixed','Freestyle',...Object.keys(packs)],input?.pack,'Mixed'),rounds:valid(rounds,Number(input?.rounds),3),seconds:valid(seconds,Number(input?.seconds),45)};
  }
  const pick=a=>a[Math.floor(Math.random()*a.length)];
  const verbs=['Borrow Buy Break','Trade Test Taste','Hide Hunt Hoard','Steal Sell Smuggle','Collect Carry Cook','Inspect Ignore Impersonate','Paint Pitch Polish','Demand Deliver Dodge'];
  const adjectives=['Haunted Hollow Hairy','Tiny Torn Tangled','Frozen Fake Flaming','Plastic Purple Priceless','Stolen Sticky Suspicious'];
  const adverbs=['Secretly Silently Suddenly','Barely Bravely Briefly','Casually Cheerfully Constantly','Reluctantly Repeatedly Recklessly'];
  function generated(theme,length){
    const [subject,otherSubject,object,otherObject,place]=packs[theme];
    const parts=[pick([subject,otherSubject]),pick(verbs),pick([object,otherObject])];
    if(length>=4)parts.splice(2,0,pick(adjectives));
    if(length===5||length===7)parts.splice(1,0,pick(adverbs));
    if(length>=6)parts.push('after',place);
    const words=parts.map(group=>group.split(' '));
    return {letters:words.map(group=>group[0][0].toUpperCase()).join(''),theme,answers:[0,1,2].map(i=>words.map(group=>group[i%group.length]).join(' '))};
  }
  function deck(raw,originals=[]){
    const config=settings(raw), lengths=levels[config.level],used=new Set(), playedScenes=new Set();
    return Array.from({length:config.rounds+1},(_,i)=>{
      const length=i===config.rounds?lengths[3]:lengths[i%3];
      const theme=config.pack in packs?config.pack:pick(Object.keys(packs));
      const curated=originals.filter(row=>row[0].length===length&&!used.has(row[0])&&(config.pack==='Freestyle'||row[1]===theme));
      let prompt;
      if(curated.length&&Math.random()<0.65){
        const [letters,category,...answers]=pick(curated);prompt={letters,theme:category,answers};
      }else{
        do {prompt=generated(theme,length)}while(used.has(prompt.letters));
      }
      if(scenes[theme]&&config.pack!=='Freestyle'){
        const available=scenes[theme].filter(scene=>!playedScenes.has(scene));
        const scene=pick(available);
        playedScenes.add(scene);
        const answers=signatures[scene];
        if(answers){
          const letters=answers[0].split(' ').map(word=>word[0]).join('');
          if(letters.length===length&&!used.has(letters))prompt={letters,answers,theme};
        }
        prompt.theme=theme+' · '+scene;
        if(answers&&prompt.answers!==answers)prompt.theme=theme+' · '+({
          Fintech:'The onboarding form asks for one more thing',
          Payments:'The transfer memo that raised eyebrows',
          'Startup pitches':'The smallest thing you could possibly launch'
        })[theme];
      }
      used.add(prompt.letters);if(config.pack==='Freestyle')prompt.theme='';return prompt;
    });
  }
  function playerName(value){
    return Array.from(String(value??'').normalize('NFKC').replace(/[\p{Cf}\p{Cc}]/gu,'').trim().replace(/\s+/gu,' ')).slice(0,18).join('').trim();
  }
  function nameKey(value){return playerName(value).toLowerCase()}
  function cleanName(value){
    const substitutes={'0':'o','1':'i','3':'e','4':'a','5':'s','7':'t','8':'b','@':'a','$':'s','!':'i','а':'a','е':'e','і':'i','о':'o','с':'c','х':'x'};
    const raw=String(value).normalize('NFKD').toLowerCase().replace(/[\p{M}\p{Cf}]/gu,'');
    const folded=raw.replace(/[0134578@$!аеіосх]/g,c=>substitutes[c]);
    const explicit=/f+u+c*k+|f+u+q+|s+h+i+t+|c+u+n+t+|a+s+s+h+o+l+e+|b+i+t+c+h+|m+o+t+h+e+r+f+|c+o+c+k+s+u+c+k+|d+i+c+k+h+e+a+d+|w+h+o+r+e+|n+[i1]+g+g+[ae]+r?|f+a+g+g+o+t+|p+u+s+s+y+|b+a+s+t+a+r+d+|d+o+u+c+h+e+b+a+g+/;
    const whole=/^(ass|arse|cock|dick|dicks|slut|sluts|twat|wank|wanker|porn|porno|penis|vagina|dildo|tits|titties|cum|fag|prick|piss|bollocks|puta|puto|mierda|pendejo)$/;
    return ![folded,raw.replace(/[0-9]/g,' ')].some(form=>{
      const words=form.split(/[^\p{L}]+/u).filter(Boolean);
      return explicit.test(words.map(word=>word==='scunthorpe'?' ':word).join(''))||whole.test(words.join(''))||words.some(word=>whole.test(word));
    });
  }
  return {playerName,nameKey,cleanName,levels,packs:Object.keys(packs),rounds,seconds,settings,deck};
})();
