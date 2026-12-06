// Nicknames are always in English: look + feeling + nature or thing, for example "Fluffy Cheerful Cucumber".
// Words may be added but never removed: people already have them in their nicknames.

const list = text => text.trim().split(/\s+/);

export const LOOKS = list(`
amber ancient angular ashen azure barefoot beaded bearded beige blue blurry bony braided bright bristly bronze brown bulky bumpy
bushy buttoned checkered chubby chunky coppery coral cottony cracked creamy crimson crinkled crisp crooked crumpled crystal curly curved
dappled dark dewy dotted downy dusty ebony elegant embroidered emerald faded feathery fluffy foamy folded freckled frilly frosty
furry fuzzy giant glassy gleaming glittery glossy golden grainy grassy green grey hairy hazel hollow huge icy indigo inky ivory
jagged knitted knotted lacy lanky lavender leafy lilac lofty long magenta marbled maroon milky mini minty misty mossy muddy narrow
oval painted pale patched pearly petite pink plaid plump pointy polished purple ragged red ribbed rosy round ruffled rusty
sandy scarlet shaggy shiny short silky silver sleek slender slim smoky smooth snowy spiky spiral spotted square starry striped
sunlit tall tangled tiny tufted turquoise twisted velvet violet wavy waxy wide wiry wooden woolly wrinkled yellow zigzag`);

export const FEELINGS = list(`
absent adoring adventurous affectionate agreeable alert amazed amused astonished attentive bashful blissful bold bouncy brave breezy bubbly
busy calm candid carefree careful caring cautious charmed chatty cheeky cheerful chilled clever comfy composed confident content cordial cosy
courageous curious daring dazzled delighted determined devoted dreamy drowsy eager earnest easygoing ecstatic elated enchanted
energetic enthusiastic excited faithful fearless focused fond forgetful forgiving friendly frisky funny generous gentle giddy giggly glad
gleeful goofy graceful grateful grinning happy harmonious helpful honest hopeful humble humming hungry idle imaginative impressed
inspired interested jolly jovial joyful jubilant keen kind laughing lazy lively loving lucky mellow merry mindful mischievous modest
musing mystified nimble noble nostalgic optimistic patient peaceful pensive perky playful pleased polite proud puzzled quiet quirky
refreshed relaxed reliable relieved rested romantic satisfied sensitive serene sentimental shy silly sincere singing sleepy smiling
snoozing snug soothed spirited spontaneous steady stubborn surprised sympathetic tender thankful thoughtful thrilled tickled tranquil trusting
unhurried upbeat warmhearted whimsical whistling wise witty wondering yawning zealous zen zesty`);

export const THINGS = list(`
acorn almond anchor apple apricot aurora badger bamboo basket beaver beetle bell birch biscuit blanket blossom blueberry boat bonfire bookmark
breeze bridge brook broom bubble bucket buckwheat bumblebee butterfly button cactus candle canyon carrot cashew cedar chamomile cherry chestnut chickpea
cinnamon cloud clover coconut comet compass cookie cricket crow cucumber cup daisy dandelion deer dolphin doorbell dragonfly drizzle dumpling
eclipse envelope feather fern fiddle fig firefly fjord forest fox garden garlic ginger glacier gooseberry grasshopper hammock harbor hazelnut hedgehog
heron hill honey horizon iceberg island jasmine jellyfish jug kettle kite kiwi ladder ladybug lagoon lake lantern lemon lentil lighthouse
lily lizard magpie mango maple marble marmot meadow melon meteor mitten moon moss moth mountain muffin mushroom nectarine needle nutmeg oak
oatmeal ocean olive onion orchard otter owl pancake papaya parsley peach peanut pebble penguin pepper piano pillow pinecone plum pocket
pond poppy porcupine potato puddle puffin pumpkin quilt raccoon radish rainbow raindrop raspberry raven river robin rocket sandcastle
scarf seagull seashell snail snowflake sparrow spoon squirrel starfish sunflower sunrise teapot thimble thistle thunder toadstool tomato tortoise
tulip turnip umbrella valley volcano walnut walrus waterfall whale willow window yarn zucchini`);

export const PARTS = [LOOKS, FEELINGS, THINGS];

/** "fluffy-cheerful-cucumber" -> "Fluffy Cheerful Cucumber" */
export const showNick = nick => nick.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
export const isNick = nick => typeof nick === 'string' && nick.split('-').length === 3 && nick.split('-').every((w, i) => PARTS[i].includes(w));
export const makeNick = randomInt => PARTS.map(words => words[randomInt(words.length)]).join('-');

/** Number of typos between two words; two swapped letters are one typo. */
export function typos(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

function nearest(word, words) {
  if (words.includes(word)) return { word, cost: 0 };
  let best = null;
  for (const w of words) {
    if (Math.abs(w.length - word.length) > 2) continue;
    const cost = typos(word, w);
    if (cost <= (w.length > 4 ? 2 : 1) && (!best || cost < best.cost)) best = { word: w, cost };
  }
  return best;
}

/**
 * Read what a person typed. Spaces and capital letters don't matter, small typos are repaired.
 * Uses only the word lists, so it says nothing about who really has an account.
 * Returns { nick, exact } or null.
 */
export function readNick(text) {
  const tokens = String(text).toLowerCase().slice(0, 80).split(/[^a-z]+/).filter(Boolean);
  const answer = found => ({ nick: found.map(f => f.word).join('-'), exact: found.every(f => f.cost === 0) });
  if (tokens.length === 3) {
    const found = tokens.map((w, i) => nearest(w, PARTS[i]));
    if (found.every(Boolean)) return answer(found);
  }
  // Written together, or with spaces in strange places: try every way to cut it.
  const all = tokens.join('');
  if (all.length < 6 || all.length > 45) return null;
  const firsts = [], lasts = [];
  for (let i = 2; i <= 16 && i < all.length; i++) {
    firsts.push([i, nearest(all.slice(0, i), LOOKS)]);
    lasts.push([all.length - i, nearest(all.slice(-i), THINGS)]);
  }
  let best = null, bestCost = Infinity;
  for (const [i, first] of firsts) {
    for (const [j, last] of lasts) {
      if (!first || !last || j - i < 2 || first.cost + last.cost >= bestCost) continue;
      const middle = nearest(all.slice(i, j), FEELINGS);
      if (!middle) continue;
      const cost = first.cost + middle.cost + last.cost;
      if (cost < bestCost) { best = [first, middle, last]; bestCost = cost; }
    }
  }
  return best && bestCost <= 4 ? answer(best) : null;
}
