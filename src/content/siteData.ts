export type SiteRoute =
  | 'home'
  | 'about'
  | 'how-to-play'
  | 'tips'
  | 'tip-article'
  | 'faq'
  | 'privacy-policy'
  | 'terms'
  | 'contact';

export interface RouteMeta {
  title: string;
  description: string;
  path: string;
}

export interface StrategyArticleSection {
  heading: string;
  paragraphs: string[];
}

export interface StrategyArticle {
  slug: string;
  title: string;
  summary: string;
  category: string;
  readMinutes: number;
  publishedDate: string;
  keyTakeaway: string;
  sections: StrategyArticleSection[];
}

export interface FaqItem {
  question: string;
  answer: string;
  category: 'Gameplay' | 'Tools & Controls' | 'Progress & Access';
}

export const SITE_URL = 'https://arrow-escape-3133.ai.studio';

export const ROUTE_META: Record<Exclude<SiteRoute, 'tip-article'>, RouteMeta> = {
  home: {
    title: 'Arrow Escape – Tap Away Arrows Brain Puzzle Game',
    description:
      'Play Arrow Escape online free. Tap unblocked arrows to clear intricate mazes, heart and leaf shapes, and train your brain with hints.',
    path: '/',
  },
  about: {
    title: 'About Us – Arrow Escape Logic Puzzle Game',
    description:
      'Learn how Arrow Escape generates guaranteed-solvable geometric arrow puzzles, why we designed a calm browser game, and our design philosophy.',
    path: '/about',
  },
  'how-to-play': {
    title: 'How to Play Arrow Escape – Complete Rules & Controls Guide',
    description:
      'Master Arrow Escape with our complete guide covering straight-ray exit rules, heart management, hints, sightline guides, magnifier loupe, and shortcuts.',
    path: '/how-to-play',
  },
  tips: {
    title: 'Puzzle Tips & Strategies – Arrow Escape Guides',
    description:
      'Read original Arrow Escape strategy articles on perimeter peeling, dependency chains, shaped silhouettes, and avoiding long-range blocker mistakes.',
    path: '/tips',
  },
  faq: {
    title: 'Frequently Asked Questions – Arrow Escape Help',
    description:
      'Find clear answers about Arrow Escape rules, guaranteed solvability, local progress saving, offline play, keyboard shortcuts, and puzzle shapes.',
    path: '/faq',
  },
  'privacy-policy': {
    title: 'Privacy Policy – Arrow Escape',
    description:
      'Read the Arrow Escape Privacy Policy detailing local browser storage, cookies, third-party advertising disclosures, and your privacy controls.',
    path: '/privacy-policy',
  },
  terms: {
    title: 'Terms and Conditions – Arrow Escape',
    description:
      'Review the Terms and Conditions governing personal gameplay, intellectual property, and responsible use of the Arrow Escape website.',
    path: '/terms',
  },
  contact: {
    title: 'Contact Us – Arrow Escape Support & Feedback',
    description:
      'Send feedback, report a puzzle display issue, suggest a new silhouette shape, or reach the Arrow Escape team with privacy and policy questions.',
    path: '/contact',
  },
};

export const STRATEGY_ARTICLES: StrategyArticle[] = [
  {
    slug: 'perimeter-first-peeling',
    title: 'The Perimeter-First Method: How to Open Dense Arrow Mazes',
    summary:
      'Why scanning the outer edges before touching the center unlocks safe cascades and reveals hidden interior exits.',
    category: 'Foundations',
    readMinutes: 4,
    publishedDate: 'December 2026',
    keyTakeaway:
      'Always sweep the top, bottom, left, and right edges for outward-facing arrowheads before attempting any interior move.',
    sections: [
      {
        heading: 'Why the Center Is Rarely the Best Opening Move',
        paragraphs: [
          'When you first open a Hard or Master board in Arrow Escape, your eyes naturally gravitate toward the longest, most dramatic coiled arrow in the middle of the silhouette. Tapping that piece right away is the most common reason players lose an early heart. Because every arrow must exit along an uninterrupted straight ray ahead of its tip, interior arrows almost always have at least one outer piece sitting across their runway.',
          'Every Arrow Escape board is mathematically constructed as a directed acyclic graph of dependencies. That guarantees at least one piece has a completely clear path off the board at all times, and on dense boards those initial free pieces sit overwhelmingly along the outer rim or immediately adjacent to open pockets.',
        ],
      },
      {
        heading: 'Running a Four-Edge Clockwise Sweep',
        paragraphs: [
          'Develop a quick habit at the start of every level: scan the top row for arrowheads pointing Up, the right edge for arrowheads pointing Right, the bottom edge for arrowheads pointing Down, and the left edge for arrowheads pointing Left. Because nothing exists outside the board boundary, an arrowhead resting on the outer perimeter and facing outward cannot be blocked by any other piece.',
          'Once you clear that first ring of outward-facing arrows, their entire winding bodies disappear from the grid, leaving behind light-grey empty dots. Often a single long arrow that hugged two sides of the board will suddenly open straight escape corridors for three or four deeper arrows.',
        ],
      },
      {
        heading: 'Spotting Parallel Runway Cascades',
        paragraphs: [
          'After clearing an outer arrow, pause for a second to check the exact row or column it just vacated. In rectangular and Classic layouts especially, arrows frequently wrap around each other in nested layers. Clearing one vertical wall along column 2 can unlock a whole stack of horizontal arrows pointing Left.',
          'By peeling methodically from the outside inward instead of guessing inside tight coils, you preserve all three hearts for the genuinely tricky middle-game bottlenecks where long-range sightlines matter most.',
        ],
      },
    ],
  },
  {
    slug: 'reading-dependency-chains',
    title: 'Tracing Dependency Chains Before You Tap',
    summary:
      'Use backward-chaining to untangle interlocked spirals and determine the exact sequence required to free a trapped centerpiece.',
    category: 'Intermediate',
    readMinutes: 5,
    publishedDate: 'December 2026',
    keyTakeaway:
      'When an arrow you want to clear is blocked, trace backward from blocker to blocker until you reach the single piece with an open lane.',
    sections: [
      {
        heading: 'Thinking in Blocking Relationships',
        paragraphs: [
          'At its core, Arrow Escape is a visual topological sorting puzzle. Each arrow either has a clear line of sight to the edge of the board or depends on one or more other arrows moving out of its path first. Instead of randomly checking arrows one by one, you can solve complex sections reliably by following a dependency chain backward.',
          'Start with any prominent blocked arrow—call it Arrow A. Follow the straight line in front of its triangular head until your eye hits a segment of another piece, Arrow B. You now know Arrow B must leave before Arrow A.',
        ],
      },
      {
        heading: 'Following the Chain to Its Root',
        paragraphs: [
          'Now trace Arrow B all the way along its bends to locate its own triangular arrowhead. Look straight ahead from Arrow B’s tip. If that lane is empty all the way to the board boundary, you have found your immediate move: tap Arrow B, wait a split second as it glides out, and recheck Arrow A.',
          'If Arrow B is also blocked by Arrow C, repeat the process once more. Because Arrow Escape verifies every generated board for zero dependency cycles, this backward chain can never loop back on itself. Within two to four hops, you are guaranteed to land on an unblocked arrow that starts the entire domino sequence.',
        ],
      },
      {
        heading: 'Handling Multi-Blocker Runways',
        paragraphs: [
          'On larger Hard and Master grids, a long arrow pointing across twelve columns may have two or three separate arrows crossing its exit ray. Before tapping it, scan the entire corridor from tip to board edge—not just the cell immediately in front of the arrowhead. Clearing the nearest blocker feels rewarding, yet a tiny two-cell hook ten squares farther away will still trigger a red collision if you tap too early.',
        ],
      },
    ],
  },
  {
    slug: 'mastering-shaped-silhouettes',
    title: 'Solving Irregular Silhouettes: Hearts, Leaves, and Stars',
    summary:
      'How concave edges, narrow tips, and diagonal boundaries change exit angles across all 16 Arrow Escape shapes.',
    category: 'Shape Mastery',
    readMinutes: 5,
    publishedDate: 'December 2026',
    keyTakeaway:
      'Concave notches—like the top cleft of a Heart or the gaps between Star points—act as extra exit walls right inside the silhouette.',
    sections: [
      {
        heading: 'Why Non-Rectangular Shapes Play Differently',
        paragraphs: [
          'In a standard rectangular grid, the only exit boundaries sit along the four straight outer walls. Irregular silhouettes such as the Heart, Leaf, Star, Butterfly, Crown, and Crescent introduce stepped diagonals and deep inward notches. An arrow pointing toward an empty notch exits the silhouette much sooner than you might expect—provided no opposite wing of the same shape crosses its line farther out.',
          'That second half of the rule is critical. For example, on a Butterfly or Crown puzzle, an arrow pointing horizontally out of the left wing still travels along a straight horizontal ray across the entire grid coordinate space. If the right wing occupies cells on that same horizontal row, the right wing blocks the left arrow until those cells are cleared.',
        ],
      },
      {
        heading: 'Working Narrow Tips and Stems First',
        paragraphs: [
          'Look closely at narrow protrusions such as the diagonal stem at the bottom-right of the Leaf, the trunk of the Pine tree, the ears of the Cat, or the nose cone of the Rocket. Because those regions are only two or three cells wide, arrows packed inside them have very few neighbors and often point straight out into open space.',
          'Clearing those tips early simplifies the silhouette visually and frees up the neck cells where longer interior coils frequently terminate.',
        ],
      },
      {
        heading: 'Combining Zoom and the Magnifier Loupe on Dense Boards',
        paragraphs: [
          'Master-tier Heart and Leaf puzzles can exceed 20 by 20 cells with dozens of tightly packed hooks. Rather than squinting or risking a mis-tap on a mobile touchscreen, use two-finger pinch zoom (or the mouse scroll wheel on desktop) to inspect dense clusters comfortably. You can also toggle the Magnifier Loupe in the bottom action bar or press M on desktop for a crisp 2.2x inspection lens directly near your cursor.',
        ],
      },
    ],
  },
  {
    slug: 'avoiding-self-block-illusions',
    title: 'Spotting Long-Range Blockers and Optical Illusions',
    summary:
      'Prevent the most frequent heart-losing mistakes by reading dot-grid alignment cleanly and using the sightline grid.',
    category: 'Accuracy',
    readMinutes: 4,
    publishedDate: 'December 2026',
    keyTakeaway:
      'Long empty stretches of grey dots make it easy to drift one row up or down by eye; enable the # Grid toggle whenever a ray crosses more than six empty cells.',
    sections: [
      {
        heading: 'The Row-Drift Illusion on Half-Cleared Boards',
        paragraphs: [
          'Paradoxically, many players lose a heart not at the crowded start of a puzzle, but when a board is already sixty percent cleared. Once large open patches of light-grey dots appear between remaining arrows, your eye has fewer structural anchor lines to track exact row and column alignment across the gap.',
          'An arrowhead on column 2 pointing Right can look completely clear when a remaining arrow segment actually sits in the exact same row on column 14. Tapping quickly in a combo streak makes it even easier to overlook a distant perpendicular line.',
        ],
      },
      {
        heading: 'How the Sightline Grid (#) Eliminates Guesswork',
        paragraphs: [
          'The # button in the bottom dock (or the G key on desktop) is built specifically to solve alignment errors without giving away the puzzle answer. Turning it on draws subtle dashed orthogonal guide lines across active rows and columns, making long-distance alignment immediately readable.',
          'On desktop browsers, hovering over any arrow while Sightlines are enabled also projects a live dotted ray straight out from that arrow’s tip—glowing blue if the path exits cleanly and highlighting the exact obstructing cell in coral red if something is in the way.',
        ],
      },
      {
        heading: 'Reading Head Direction vs. Tail Bends',
        paragraphs: [
          'Another subtle visual trap happens with short U-turn or hook arrows on dense boards. Because the tail sits right next to the arrowhead, a quick glance can confuse which end carries the triangle tip. Always confirm the triangular arrowhead first and trace strictly outward from the point of the triangle—never from the rounded tail cap.',
        ],
      },
    ],
  },
  {
    slug: 'saving-hints-for-bottlenecks',
    title: 'Smart Hint Discipline and Managing Your Three Hearts',
    summary:
      'Learn how Arrow Escape selects high-impact hint targets and when to use a hint instead of risking your last heart.',
    category: 'Tactics',
    readMinutes: 4,
    publishedDate: 'December 2026',
    keyTakeaway:
      'Use a hint when you have already scanned all four edges and still cannot spot an exit—hints prioritize the free arrow that unlocks the most downstream paths.',
    sections: [
      {
        heading: 'How the Hint Algorithm Chooses an Arrow',
        paragraphs: [
          'When you press the Lightbulb button (or press H on desktop), Arrow Escape does not simply highlight a random free piece. Instead, it evaluates every currently unblocked arrow and checks how many blocked arrows would become newly unblocked if that piece were removed first. The game then illuminates the highest-impact free arrow in glowing electric blue.',
          'Because hints target structural keystones rather than trivial corner pieces, a single well-timed hint on a dense Hard or Master board often cracks open an entire locked quadrant.',
        ],
      },
      {
        heading: 'Protecting Your Three Hearts',
        paragraphs: [
          'Each puzzle gives you three hearts, and tapping a blocked arrow costs one heart while pulsing a red impact ring directly on the obstructing cell. Treat the first accidental bump as useful information: look immediately at where the red ring appeared, because that tells you which arrow needs to move first.',
          'Never gamble blindly when you are down to your final heart. There is no countdown clock pressuring you in Arrow Escape—taking ten extra seconds to zoom in, toggle the # Grid, or spend a hint preserves your progress and keeps your winning streak intact.',
        ],
      },
      {
        heading: 'Building Sustainable Spatial Focus',
        paragraphs: [
          'Completing levels automatically rewards you with bonus hints so you always have backup available when stepping up into larger 18x18 or 21x21 Master silhouettes. Over time, practicing deliberate edge sweeps and backward dependency tracing makes even complex Heart and Leaf boards feel calm, logical, and deeply satisfying to clear.',
        ],
      },
    ],
  },
];

export const FAQ_ITEMS: FaqItem[] = [
  {
    category: 'Gameplay',
    question: 'Is Arrow Escape free to play?',
    answer:
      'Yes. Arrow Escape is completely free to play directly in your web browser on desktop, tablet, and mobile devices with no downloads or paid subscriptions required.',
  },
  {
    category: 'Progress & Access',
    question: 'Do I need to create an account or log in to play?',
    answer:
      'No. Every level, shape mode, guide, and tool on Arrow Escape loads immediately without registration or sign-in. Your campaign progress and settings are saved automatically in your browser.',
  },
  {
    category: 'Gameplay',
    question: 'Is every Arrow Escape puzzle guaranteed to be solvable?',
    answer:
      'Yes. Our generator builds every board using a cycle-free dependency graph and runs a full topological verification pass before presenting the puzzle. It is mathematically impossible for a generated board to contain an unsolvable deadlock.',
  },
  {
    category: 'Gameplay',
    question: 'Why did an arrow flash red and cost me a heart?',
    answer:
      'An arrow can only escape if every grid cell straight ahead of its triangular tip—all the way to the outer edge of the grid—is empty. If another arrow occupies any cell along that straight line, the tapped arrow recoils in red, highlights the exact blocking cell with a red ring, and deducts one of your three hearts.',
  },
  {
    category: 'Gameplay',
    question: 'What happens if I lose all three hearts on a level?',
    answer:
      'Running out of hearts ends your current attempt and shows the Out of Hearts dialog. You can immediately click Try Again to restart the exact same level fresh with three full hearts, or return to the Main Menu to pick another puzzle.',
  },
  {
    category: 'Tools & Controls',
    question: 'How do the Hint, Sightline Grid (#), and Magnifier buttons work?',
    answer:
      'The Lightbulb button highlights a currently unblocked arrow in electric blue, prioritizing moves that unlock other trapped arrows. The # button toggles dashed alignment grid lines and live sightline previews on hover. The Magnifier button activates a 2.2x circular lens near your cursor or touch point for dense boards.',
  },
  {
    category: 'Tools & Controls',
    question: 'Are there keyboard shortcuts for desktop players?',
    answer:
      'Yes. During active gameplay you can press H for a Hint, G to toggle Grid and Sightlines, M to toggle the Magnifier Loupe, R to restart the current level, + or - to zoom in and out, 0 to reset zoom to 100%, and Escape to close open dialogs.',
  },
  {
    category: 'Gameplay',
    question: 'Can I play specific shapes like Heart, Leaf, or Star anytime?',
    answer:
      'Yes. On the Home page, switch from Campaign Levels to the Shape Studio tab. You can choose from all 16 silhouettes—including Classic, Heart, Leaf, Diamond, Star, Crown, Pine, Butterfly, Cat, Rocket, Cross, Crescent, Fish, Arrow, House, and Shield—and generate a new puzzle at Easy, Normal, Hard, or Master difficulty.',
  },
  {
    category: 'Progress & Access',
    question: 'How is my level progress saved? Will refreshing erase it?',
    answer:
      'Your unlocked level, completed level checkmarks, total arrows cleared, hint count, dark mode preference, and sound setting are stored locally inside your browser using localStorage. Refreshing the page keeps your progress intact on the same browser and device.',
  },
  {
    category: 'Progress & Access',
    question: 'Does Arrow Escape work on both mobile phones and desktop screens?',
    answer:
      'Yes. The puzzle canvas dynamically scales to high-DPI mobile, tablet, and desktop displays, supporting tap gestures, two-finger pinch-to-zoom, drag-to-pan when zoomed in, and mouse wheel zoom.',
  },
  {
    category: 'Tools & Controls',
    question: 'Can I turn off sound effects or switch to Dark Canvas mode?',
    answer:
      'Yes. Click the Settings gear icon in the top-right corner at any time to toggle Sound Effects, switch between the crisp white canvas and Midnight Dark Canvas, or configure Grid Sightlines and the Magnifier Loupe.',
  },
  {
    category: 'Progress & Access',
    question: 'How can I report an issue or suggest a new puzzle shape?',
    answer:
      'Visit our Contact Us page from the website footer or navigation menu to share bug reports, browser compatibility feedback, or ideas for new silhouette shapes.',
  },
];

export function parseRoute(pathname: string): { route: SiteRoute; slug?: string } {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return { route: 'home' };
  if (clean === '/about') return { route: 'about' };
  if (clean === '/how-to-play') return { route: 'how-to-play' };
  if (clean === '/tips') return { route: 'tips' };
  if (clean.startsWith('/tips/')) {
    const slug = clean.slice('/tips/'.length);
    const exists = STRATEGY_ARTICLES.some((a) => a.slug === slug);
    return exists ? { route: 'tip-article', slug } : { route: 'tips' };
  }
  if (clean === '/faq') return { route: 'faq' };
  if (clean === '/privacy-policy') return { route: 'privacy-policy' };
  if (clean === '/terms') return { route: 'terms' };
  if (clean === '/contact') return { route: 'contact' };
  return { route: 'home' };
}
