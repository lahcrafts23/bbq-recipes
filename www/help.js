// "How do I...?": what the app can do, in the words someone would use, each with a button that goes there. Search finds these too.
window.Help = a => {
  'use strict'; const {h, WEB, SITE, go} = a;
  // [question, answer, where it is, button, extra words to find it by, 'app' or 'site' if it is only there]
  const ALL = [
    ['Cooking', [
      ['Cook a recipe step by step', 'Open the recipe and tap Start cooking. You get one step at a time in big text, with how much you need for it and a timer.', 's-all', 'Choose a recipe', 'start mode instructions'],
      ['Have the steps read out loud', 'In cooking mode, tap Read the steps out loud. Each step is read when you get to it. Tap Say it again to repeat it.', 's-all', 'Choose a recipe', 'voice speak talk hands listen audio'],
      ['Work out when to start', 'Open the recipe, tap More options, then Work out when to start. Set when you want to eat, and every step gets a time.', 's-all', 'Choose a recipe', 'schedule time ready reminder reminders'],
      ['Cook several dishes for one meal', 'Add your dishes, set when you want to eat, and you get one list of jobs with times.', 'meal', 'Plan a meal', 'menu guests party people feed'],
      ['Plan the days ahead', 'Open the Planner. Add a meal to each day, or let the app fill the week. Tap Calendar to look a month at a time. Then tap Add to the shopping list under the plan.', 'week', 'Planner', 'weekly planner calendar month days dinners menu ahead'],
      ['See what I have planned', 'Open Plan a meal from the menu, then tap My plans at the top. It lists every meal and recipe you have planned.', 'plans', 'My plans', 'saved schedule'],
      ['Send a planned meal to someone', 'Tap Share beside it in My plans. They get a link with the dishes, times and recipes, and can use the plan themselves.', 'plans', 'My plans', 'share invite friends family link'],
      ['Move through the steps faster', WEB ? 'Swipe left or right while cooking. On a keyboard, use the arrow keys, and press / to search.' : 'Swipe left or right while cooking. Hold your finger on the app\u2019s icon to go straight to Add a recipe, Shopping list, Timers or Favourites.', '', '', 'shortcut swipe keyboard quick icon'],
      ['Undo something', 'After you delete or clear something, tap Undo in the bar at the top. It stays there for 10 seconds.', '', '', 'mistake accident restore back deleted'],
      ['Set a timer', 'Tap a time to start it. You can run several at once.', 'timers', 'Timers', 'alarm clock minutes countdown'],
      ['Know how much charcoal to use', 'Pick the kind of fire and how long you need it. It also covers the vents.', 'coals', 'Charcoal guide', 'briquettes vents snake heat fire light chimney coal'],
      ['Know when meat is done', 'The best temperature for each kind of meat, and what is safe.', 'temps', 'Meat temperatures', 'temperature temp internal rare medium safe doneness'],
      ['Use my thermometer', 'See live temperatures, and get an alarm when the meat is ready.', 'thermo', 'Thermometer', 'inkbird probe alarm wifi temperature', 'app']]],
    ['Recipes', [
      ['Find something to cook', 'Tap Find a recipe on the home page, then choose how much time you have and what you feel like. Tap Pick one for me if you cannot decide.', 's-all', 'All recipes', 'filter search random choose ideas'],
      ['Use up what I have', 'Tap what is in your kitchen to see which recipes are closest.', 'have', 'What can I make?', 'ingredients pantry fridge leftovers cupboard'],
      ['Make more or less of a recipe', 'Open it and change the number above the ingredients. You can go by people or by the weight of your meat.', 's-all', 'Choose a recipe', 'scale double half size weight portions servings'],
      ['Fill my rub container', 'Open a rub and type how many ml your container holds. Every amount changes to fit.', 'rubs', 'Rubs', 'jar shaker ml grams spice'],
      ['Cook it on something else', 'Open the recipe and tap Cook it another way, near the top.', 's-all', 'Choose a recipe', 'oven gas stove stovetop pan pot convert swap version'],
      ['Change an ingredient', 'Open the recipe, tap More options, then Ask for a change. Say what you want, tap Work out the changes, then Change this recipe. To change it yourself, tap Edit recipe.', 's-all', 'Choose a recipe', 'edit swap substitute replace allergy sauce thicker runnier'],
      ['Add my own recipe', WEB ? 'Tap Paste it, or use a link, then Sort it out for me. You can also add it from a photo or type it in.' : 'Tap Paste it, or use a link, then Sort it out for me. You can also add it from photos or a video, or type it in.', 'add', 'Add a recipe', 'new type paste photo video screenshot import'],
      ['Add a recipe from Facebook, Instagram or a website', 'Tap Share there and choose What\u2019s Cooking. If the recipe is not in the post, the app searches the web for it by itself. You can share screenshots and videos the same way.', 'incoming', 'How it works', 'reel share link tiktok social media web page url', 'app'],
      ['Add a recipe from a link', 'Copy the link of a post or a recipe page, then in Add a recipe tap Paste it, or use a link, and Sort it out for me. If the recipe is not on the page or under the post, the app searches the web for it.', 'add', 'Add a recipe', 'instagram facebook tiktok url paste copy website reel'],
      ['Add a recipe from a photo', 'In Add a recipe, tap Photo and pick up to 4 photos of one recipe. An AI reads it, so check the amounts before you save. If there are several recipes on the photo, it splits them up. The photo stays with the recipe, and only you see it unless you tick the box.', 'add', 'Add a recipe', 'picture screenshot handwriting page book scan read camera'],
      ['Add lots of recipe photos at once', 'In Add a recipe, tap Lots of photos at once and pick them all, even if they are mixed up. The app works out which photos go together, and you can move any that are wrong. Then you check each recipe. You can stop and come back later.', 'pile', 'Lots of photos', 'many several bulk batch multiple screenshots gallery sort import'],
      ['Get a recipe out of a long video', 'Record your screen with media sounds on while it plays, then tap Share on the recording and choose What\u2019s Cooking. It writes down everything that is said, then Claude turns that into a recipe.', 'long', 'Long videos', 'record screen demo listen youtube reel hour', 'app'],
      ['Fix or hide a notice on a recipe', 'Tap Use the suggestion to change the recipe to what it says, or Checked, hide this if it is fine. Things to check has all of them in one place, and you can bring any back.', 'checks', 'Things to check', 'check this warning notification wrong missing hide dismiss'],
      ['Change a suggestion to something else', 'On the notice, tap Change it my way and type what you want instead. To write the exact words yourself, tap Type my own beside the suggestion.', 'checks', 'Things to check', 'type own words different suggestion instead'],
      ['Take out suggestions', 'Open the notice and tap Ignore it, use the original. If there is no notice, tap More options, then Tidy up the method. Tick the ones you do not want.', 'checks', 'Things to check', 'original photo wording ignore suggestion revert'],
      ['Make a long recipe shorter', 'Open the recipe and tap More options, then Tidy up the method. It joins the short steps together. Nothing is taken out, and you can undo it.', 's-all', 'Choose a recipe', 'too many steps simplify shorten fewer combine'],
      ['Compare shop prices', 'Open your shopping list and tap Compare prices and where to go. It starts with rough guesses. Take a photo of a receipt to use real prices.', 'prices', 'Compare prices', 'cost cheap cheapest supermarket paknsave woolworths countdown new world receipt money budget'],
      ['Make a shopping list', 'Tap Add to shopping list on any recipe. The same things are added together, and you can type in your own.', 'shop', 'Shopping list', 'buy groceries supermarket'],
      ['Add photos of my food', 'In cooking mode, tap Take a photo at any step. You can also add them under More options on a recipe. Tap a photo to change how it looks, or make it the main one. New photos are shared with everyone.', 'cooks', 'My cooks', 'picture camera image tasty edit main cover gallery'],
      ['Remember how a cook went', 'Log a cook with stars, photos and what to change. You see it the next time you open that recipe.', 'cooks', 'My cooks', 'log notes diary rating stars history']]],
    ['The app', [
      ['Share it with friends', 'New recipes go to everyone who has the app or the link. If someone edits one, only their own copy changes.', 'sharing', 'Sharing', 'link send owner', 'share'],
      ['Keep my notes safe', WEB ? 'Your notes are only in this browser. Copy them now and then so you can bring them back.' : 'Your notes, favourites and cooks are only on this phone. Save a backup now and then.', 'backup', WEB ? 'Keep a copy' : 'Back up', 'backup restore file new phone lost'],
      ['Put it on my home screen', 'On an iPhone, tap the share button in Safari, then Add to Home Screen. On Android, tap Chrome\u2019s 3 dots, then Add to Home screen. It opens without internet after that.', '', '', 'install app icon iphone offline', 'site'],
      ['Change my sections', 'Add, rename or remove sections, and move recipes between them.', 'sections', 'Sections', 'category categories folder', 'app'],
      ['Get the newest version', 'Check for an update and install it without leaving the app.', 'updates', 'Updates', 'update upgrade build version', 'app'],
      ['Make the writing bigger, or change the colours', 'Settings has three text sizes, and light or dark colours.', 'settings', 'Settings', 'text font size read glasses small dark light night mode theme screen tools'],
      ['Know what other people can see', 'Recipes, food photos and prices are shared. Notes, favourites and plans are not.', 'privacy', 'What is shared', 'privacy private data share safe delete'],
      ['Use it without internet', 'Saved recipes, plans, timers and guides all work. Adding from a photo, asking for a change and getting new recipes need internet.', '', '', 'offline wifi signal no data camping'],
      ['Say something is not working', 'In Settings, tap Something not working? and type what happened.', 'settings', 'Settings', 'problem bug broken crash error contact support report feedback']]],
  ].map(([t, list]) => [t, list.filter(x => !x[5] || x[5] === 'app' && !WEB || x[5] === 'site' && SITE || x[5] === 'share' && (SITE || !WEB))]);
  const norm = t => t.toLowerCase().replace(/[^a-z0-9 ]/g, ' ');
  return {
    view: () => [h('h2', {}, 'How do I\u2026?'), h('p', {}, 'Tap one to see how. You can also type a word, such as timer, in the box at the top.'),
      ALL.map(([t, list]) => [h('h3', {}, t), list.map(([q, text, to, name]) => h('details', {}, h('summary', {}, q), h('div', {}, h('p', {}, text), to ? h('button', {class: 'main', onclick: () => go(to)}, name) : null)))])],
    // Every word has to start a word in the question, the button or the extra words.
    find: words => ALL.flatMap(([, l]) => l).map(([q, text, to, name, extra]) => ({q, to: to || 'help', name: name || q, what: q, all: norm(`${name} ${extra}`).split(' ')})).filter(x => words.every(w => w.length > 2 && x.all.some(y => y.startsWith(w)))).filter((x, i, l) => l.findIndex(y => y.to === x.to) === i).filter(x => x.to !== 's-all').slice(0, 3),
  };
};
