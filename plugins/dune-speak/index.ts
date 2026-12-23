import { getModules } from '@valenced/modules/finders'
import { withProps } from '@valenced/modules/finders/filters'
import { before } from '@valenced/patcher'

type Table = [string, string][];
interface Rule { pattern: RegExp; replacement: string; }

const APOS = "['’‘`\u00b4ʼ]";
const VERBS = "be|go|do|see|get|have|take|try|come|make|help|need|never|always|just|not|let|tell|call|find|give|show|keep|stay|wait|look|check|bring|meet|send|fix|eat|drink|like|say|rather|love|want|think|guess|better";
const TYPO_SNAP = true;
const TYPO_SNAP_MIN = 7;

// "key=replacement" pairs, separated by |
const table = (s: string): Table => s.split("|").map(p => p.split("=") as [string, string]);

const SLANG = table(
    "i'm=I am|i've=I have|i~ll=I will|i~d=I would|you're=you are|you've=you have|you~ll=you will|you~d=you would|we~re=we are|we've=we have|we~ll=we will|" +
    "they're=they are|they've=they have|they'll=they will|it~s=it is|he~s=he is|she~s=she is|that's=that is|what's=what is|there's=there is|here's=here is|let~s=let us|" +
    "u=you|yu=you|ya=you|ur=you|yur=you|y'all=you|yall=you|r=are|y=why|b=be|n=and|&=and|w/=with|b4=before|2day=today|2moro=tomorrow|2morrow=tomorrow|tmrw=tomorrow|tmr=tomorrow|tonite=tonight|" +
    "pls=please|plz=please|plis=please|pleez=please|thx=thanks|thnx=thanks|thanx=thanks|tysm=thanks|tyvm=thanks|ty=thanks|" +
    "idk=I don't know|dunno=I don't know|dno=I don't know|idc=I don't care|ik=I know|ily=I love you|ilu=I love you|ilysm=I love you|" +
    "bc=because|cuz=because|coz=because|cus=because|cos=because|gonna=going to|gunna=going to|wanna=want to|gotta=got to|lemme=let me|gimme=give me|" +
    "ppl=people|sum1=someone|any1=anyone|every1=everyone|no1=no one|gud=good|gm=good morning|gn=good night|luv=love|fren=friend|frend=friend|" +
    "wat=what|wut=what|wen=when|wher=where|cya=goodbye|bai=goodbye|bye=goodbye|hi=hello|hey=hello|heya=hello|hii=hello|" +
    "nah=no|nope=no|yea=yes|yeah=yes|yep=yes|yup=yes|dun=don't|dnt=don't"
);

const PHRASES = table(
    "thank you=Than-k...|thanks=Than-k...|thank=Than-k...|I don't know=Dune... not... know...|I do not know=Dune... not... know...|" +
    "I don't understand=Dune... not... know...|I do not understand=Dune... not... know...|I feel bad=Dune... fee-l ba-d...|I am hungry=Dune... hungry...|" +
    "I am tired=Dune... ti-red...|I am scared=Dune... sca-red...|I am sad=Dune... sad...|I need help=Dune... nee-d he-lp...|I want food=Dune... wan-t... foo-d...|" +
    "I want water=Dune... wan-t... wa-ter...|what happened=Wh-at... happen...?|what is that=Wh-at...?|where are you=Whe-re...?|good morning=Hel-lo...|" +
    "good night=Sle-ep...|I love you=Dune... li-ke... fri-end...|leave me alone=Dune... no... go...|come here=He-re...|go away=Go... a-way...|be quiet=No... noise..."
);

const YOU = table("yourselves=Fri-end|yourself=Fri-end|yours=Fri-end|your=Fri-end|you=Fri-end");

const PRONOUNS = table("myself=Dune|ourselves=Dune|mine=Dune|ours=Dune|my=Dune|me=Dune|i=Dune|we=Dune|us=Dune");

const WORDS = table(
    "understanding=know|understand=know|understood=know|confused=not... know|confusing=wei-rd|beautiful=pre-tty|wonderful=goo-d|delicious=tas-ty|terrible=ba-d|horrible=ba-d|" +
    "amazing=goo-d|fantastic=goo-d|excellent=goo-d|disgusting=ba-d|interesting=wei-rd|important=mu-ch|something=thing|anything=thing|everything=all... thing|nothing=no-thing|" +
    "someone=per-son|somebody=per-son|everybody=per-son|everyone=per-son|friends=fri-ends|friend=fri-end|people=per-son|person=per-son|hungry=hun-gry|starving=star-ve|" +
    "thirsty=wan-t wa-ter|dehydrated=d-ry|sleeping=sle-ep|sleepy=ti-red|tired=ti-red|sleep=sle-ep|water=wa-ter|drink=d-rink|eating=ea-t|eaten=ea-t|" +
    "food=foo-d|please=plea-se|hello=hel-lo|goodbye=bye...|good=goo-d|bad=ba-d|better=bet-ter|worse=ba-d|happy=ha-pi|happiness=ha-pi|" +
    "sadness=sad|angry=an-gry|scared=sca-red|afraid=sca-red|worried=sca-red|painful=hur-t|pain=hur-t|hurt=hur-t|healing=fix|broken=no work|" +
    "working=work|moving=mo-ve|movement=mo-ve|move=mo-ve|stop=s-top|running=run|walking=wa-lk|little=sm-all|small=sm-all|large=bi-g|" +
    "bigger=mo-re bi-g|biggest=ve-ry bi-g|very=mu-ch|really=mu-ch|much=mu-ch|more=mo-re|enough=e-noff|cold=co-ld|warm=war-m|hot=ho-t|" +
    "yellow=ye-llow|blood=b-lood|bleeding=bl-eed|leaking=le-ak|dangerous=ba-d|danger=ba-d|monster=bad... thing|enemy=bad... per-son|weapon=hit... thing|weaponry=hit... thing|" +
    "machine=thing|computer=thing|vehicle=car|because=why|before=be-fore|after=af-ter|today=to-day|tomorrow=next... day|yesterday=last... day|outside=out-side|" +
    "inside=in-side|somewhere=whe-re|everywhere=all... place|nowhere=no... place|probably=maybe|perhaps=maybe|maybe=ma-ybe|always=all... time|never=no... time|sometimes=some... time|" +
    "remember=know|forget=not... know|forgot=not... know|thinking=think|thought=think|talking=talk|speaking=talk|listening=hear|listen=hear|looking=look|" +
    "watching=look|waiting=wa-it|need=nee-d|want=wan-t|like=li-ke|love=li-ke|feeling=fee-l|feel=fee-l|know=kno-w|do not=no|" +
    "does not=no|did not=no|can not=no can|don't=no|doesn't=no|didn't=no|can't=no can|cannot=no can|won't=no will|isn't=no|" +
    "aren't=no|wasn't=no|weren't=no|shouldn't=no|wouldn't=no|couldn't=no can|hasn't=no|haven't=no|hadn't=no|ain't=no"
);

const STOP_WORDS = ["the", "a", "an", "is", "are", "am", "was", "were", "be", "been", "being", "and", "but", "or", "so", "that", "which", "who"];

function fuzzy(key: string, boundary = "\\p{L}\\p{N}"): string {
    const text = key.toLowerCase();
    let out = `(?<![${boundary}])`;
    for (let i = 0; i < text.length;) {
        const c = text[i];
        if (c === " ") { out += "\\s*"; i++; continue; }
        if (c === "'") { out += APOS + "?"; i++; continue; }
        if (c === "~") { out += APOS; i++; continue; }
        const esc = c.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");
        if (!/\p{L}/u.test(c)) { out += esc; i++; continue; }
        let n = 1;
        while (text[i + n] === c) n++;
        out += n === 1 ? `${esc}+` : `${esc}{${n},}`;
        i += n;
    }
    return out + `(?![${boundary}])`;
}

const rule = (source: string, replacement: string): Rule => ({ pattern: new RegExp(source, "giu"), replacement });
const build = (t: Table) => t.map(([k, v]) => rule(fuzzy(k), v));
const apply = (text: string, rules: Rule[]) => rules.reduce((s, r) => s.replace(r.pattern, () => r.replacement), text);

const RULES = [
    rule(`(?<![\\p{L}\\p{N}])i+l{2,}(?=\\s+(?:${VERBS})(?![\\p{L}]))`, "I will"),
    rule(`(?<![\\p{L}\\p{N}])i+d+(?=\\s+(?:${VERBS})(?![\\p{L}]))`, "I would"),
    ...build(SLANG),
    ...build(PHRASES),
    ...build(YOU),
    ...build(PRONOUNS),
    ...build(WORDS),
    // Hyphens count as part of a word here, so "an-gry" and "be-fore" survive
    ...STOP_WORDS.map(w => rule(fuzzy(w, "\\p{L}\\p{N}\\-"), "")),
];

const KNOWN = new Set<string>(STOP_WORDS);
for (const [k, v] of [...SLANG, ...PHRASES, ...YOU, ...PRONOUNS, ...WORDS])
    for (const w of `${k} ${v}`.match(/\p{L}+/gu) ?? []) KNOWN.add(w.toLowerCase());

const SNAP_KEYS = WORDS.map(([k]) => k).filter(k => k.length >= 6 && /^\p{L}+$/u.test(k));

function withinOneEdit(a: string, b: string): boolean {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0, edited = false;
    while (i < a.length && j < b.length) {
        if (a[i] === b[j]) { i++; j++; continue; }
        if (edited) return false;
        edited = true;
        if (a.length > b.length) i++;
        else if (a.length < b.length) j++;
        else { i++; j++; }
    }
    return Number(edited) + (a.length - i) + (b.length - j) <= 1;
}

function isAdjacentSwap(a: string, b: string): boolean {
    if (a.length !== b.length) return false;
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    return i < a.length - 1 && a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
}

const snapTypos = (text: string) => text.replace(new RegExp(`\\p{L}{${TYPO_SNAP_MIN},}`, "gu"), word => {
    const lower = word.toLowerCase();
    if (KNOWN.has(lower)) return word;
    return SNAP_KEYS.find(k => withinOneEdit(lower, k) || isAdjacentSwap(lower, k)) ?? word;
});

// Discord syntax that must be sent untouched: code, links, mentions, emoji, timestamps, line markers
const PROTECTED = /```[\s\S]*?```|``[\s\S]*?``|`[^`\n]*`|\[[^\]\n]*\]\([^)\n]*\)|<[^<>\s]+>|<\/[^<>\n]+:\d+>|[a-z][a-z0-9+.-]*:\/\/[^\s>|]+|@(?:everyone|here)|:\w+:|^[ \t]*(?:>>>|>|-#|#{1,3}|[-*+]|\d+\.)[ \t]+/gim;

function speakLine(line: string): string {
    if (!line.trim()) return line;
    let s = line.replace(/\s+/g, " ").trim();
    if (TYPO_SNAP) s = snapTypos(s);
    s = apply(s, RULES);
    s = s.replace(new RegExp(`(?<=\\p{L})${APOS}(?:s|re|ve|ll|d|m)(?!\\p{L})`, "giu"), "");
    s = s.replace(/\s+/g, " ").trim()
        .replace(/(?<!\.\.)([.!?])\s+/g, "$1... ")
        .replace(/\s+([,.!?])/g, "$1");
    return s || "...";
}

function duneSpeak(message: string): string {
    if (!message.trim() || message.trimStart().startsWith("/")) return message;

    // Swap protected chunks for private-use characters, which no rule matches
    const saved: string[] = [];
    let s = message.replace(PROTECTED, m => String.fromCharCode(0xe000 + saved.push(m) - 1));

    s = s.replace(new RegExp(APOS, "g"), "'")
        .normalize("NFKC")
        .replace(/[\u200B-\u200D\u2060\uFEFF\u00AD]/g, "");

    s = s.split("\n").map(speakLine).join("\n");

    return s.replace(/[\ue000-\uf8ff]/g, c => saved[c.charCodeAt(0) - 0xe000] ?? c);
}

type MessageActions = {
    sendMessage: (channelId: string, message: { content: string }, ...rest: unknown[]) => unknown
    receiveMessage: (...args: unknown[]) => unknown
}

export default plugin({
    start({ cleanup }) {
        cleanup(
            getModules(withProps<MessageActions>('sendMessage', 'receiveMessage'), actions => {
                cleanup(
                    before(actions, 'sendMessage', args => {
                        const message = args[1]
                        if (typeof message?.content === 'string')
                            args[1] = { ...message, content: duneSpeak(message.content) }
                        return args
                    }),
                )
            }),
        )
    },
})
