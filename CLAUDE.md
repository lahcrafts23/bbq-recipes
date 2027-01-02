# What's Cooking

Plain HTML, CSS and JavaScript in `www/`, wrapped as an Android app in `android/`, and served as a website by `site/worker.js`. Tests are in `tests/`. Everything must stay free to run. This project is public: no recipes, photos, keys or personal details in it.

## Check every new or changed feature against this list

The owner asked for this standing rule. Go through it before writing the feature, and again on screenshots (light and dark, a 320 px and a 390 px phone, biggest text) before releasing. Do not remove features to meet it: move, merge or fold them.

1. **Simple.** Each page has one clear purpose and one main button. The most used thing comes first. Anything used now and then is folded away, with a heading that says what is inside. If it can be done in fewer taps, do that.
2. **Everyday words.** Short names, the same name for the same thing everywhere, buttons that say what they do. Explain unusual terms. No internal wording.
3. **Easy to find.** In the menu or on the page where people would look, one to three taps from home. No hidden gestures as the only way. No two pages that do the same job.
4. **Familiar and consistent.** Same button styles, spacing, tabs and positions as the other pages. Things that look alike behave alike.
5. **Shows what is happening.** Say when something is saved, loading, offline or failed. Show what is selected without relying on colour alone.
6. **Hard to get wrong, easy to undo.** Sensible defaults, warnings before anything that cannot be undone, Undo where possible, Cancel and Back always work, and nothing typed is lost.
7. **Nothing to remember.** Show the numbers, names and choices where they are needed. Keep people's choices between visits.
8. **Empty pages help.** Say why it is empty and give the button for the next step. Loading, empty and failed look different.
9. **Errors** say what went wrong and what to do next, in plain words.
10. **Works for everyone.** Tap targets of 48 px, readable contrast, labels for screen readers, headings in order, keyboard focus kept, big text, no sideways scrolling.
11. **Calm.** Few colours, few outlines, short text, plenty of space, no decoration for its own sake.
12. **Reliable.** Works without internet where it can, on slow phones, and with data saved by older versions. Old features still pass their tests.
13. **Private and honest.** Ask only for what is needed, say what is shared, no pressure and no tricks.
14. **First-time test.** Could someone who has never seen the app do this without help? If they would have to guess, redesign it.

Ingredients: every path that adds a recipe ends in `putSorted` or `saveTyped`, and both use `Sorter.lost` to notice ingredients that are missing or in the steps. Keep it that way for any new path, and add new layouts that fail to `tests/layouts.test.js`.

Steps: a line only counts as a step if `Sorter.acts` says it tells you to do something. Lines that are taken the wrong way go in `tests/steps.txt`; fix the rule, not the one line.

Chat: hashtags and lines such as "Save this one for later!" are taken out by `Sorter.noChat`, one sentence at a time. Anything missed, or wrongly taken out, goes in `tests/chat.txt`.

Sets: `Sorter.several` decides if what came in is more than one recipe (by title, or three parts that each have meat). Photos, links and pasted words that are go to `www/pile.js`.

Descriptions: `/api/blurbs` has one line for each shared recipe, written once by the AI on the website (`writeBlurbs`, ten at a time, stops early in the day). A person's own line is `r.blurb`. `blurbOf` in app.js picks which to show, and `Sorter.plainLine` is used until there is one. The lines in `site/lines.json` were written by hand; the examples in the `BLURB` prompt set how the AI's sound (plain, like telling a friend, never like an advert).
