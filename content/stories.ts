/**
 * Everything the site knows about a story except its text.
 * The text lives in content/stories/<slug>/text.md and is never edited by hand.
 */

/** How a story is read: features/reader/forms has one file for each. */
export type FormName = "road" | "slope" | "lake" | "book";
export type SkinName = "frost" | "snow" | "ice" | "candle";

export type Picture = {
  src: string;
  /** Upright version for phones, when there is one. */
  tall?: string;
  /** Width by height, when it is not 16:9. */
  ratio?: number;
  /** Version for the fixed picture on wide screens: the same, and more of it below (the plain one is its upper 0.7934). */
  stage?: string;
  alt: string;
  /** The picture appears beside the paragraph that starts with these words. */
  at: string;
  /** Which part must stay in view when the picture is cropped, 0..1. */
  focus?: [number, number];
  /** lamp: the light in the picture sinks and returns, slowly. snow: it is snowing in it. */
  effect?: "lamp" | "snow";
  /** The small things that move in it: what, and where in the picture (0..1), and how large. */
  life?: Life[];
};

/**
 * glow: a lamp that trembles. flame: a fire. blink: an indicator light. signal: three flashes and a pause.
 * left, right: breath in the cold, going that way. steam: over a cup. pulse: the line on a heart monitor.
 */
export type LifeName = "glow" | "flame" | "blink" | "signal" | "left" | "right" | "steam" | "pulse";
export type Life = [kind: LifeName, x: number, y: number, size?: number];

export type Story = {
  slug: string;
  title: string;
  genre: string;
  age: "13+" | "16+";
  warning: string;
  /** One or two sentences, always the story's own words. */
  hook: string;
  synopsis: string[];
  skin: SkinName;
  form: FormName;
  /** Its door on the ground floor of the front page: public/art/corridor/door-N.webp and room-N.webp. */
  door: number;
  pictures: Picture[];
};

export type Part = {
  n: number;
  slug: string;
  genre: string;
  hook: string;
  pictures?: Picture[];
};

/** The gate at the top of the stairs. It has no stories yet, so it does not open. */
export const PREMIUM = {
  slug: "premium",
  title: "Premium",
  facts: "Удахгүй нээгдэнэ",
  hook: "Энэ хаалганы цаана Premium уншигчдад зориулсан зохиолууд байх болно.",
  door: 0,
};

/** Newest first. */
export const STORIES: Story[] = [
  {
    slug: "us-irlee",
    title: "Ус ирлээ",
    genre: "Зомби, сүйрэл",
    age: "16+",
    warning: "Цус, үхэл, хүүхэд аюулд орох үзэгдэлтэй.",
    hook: "Манай гудамжинд ус ирэхээр хичнээн олон хүн гарч ирж чаддагийг би тэр шөнө үзсэн юм.",
    synopsis: [
      "Тэр олон хүнээс яг манай дүү л зугтаж явахдаа усныхаа савны тагийг эргэж очоод авдаг байгаа.",
      "Баасан гарагт уг нь манай гудамжинд ус түгээх хуваарь байгаагүй юм.",
      "«За, ус ирлээ, усаа аваарай! Дээд гудамжныхан савтайгаа буугаад ирээрэй!»",
    ],
    skin: "frost",
    form: "road",
    door: 1,
    pictures: [
      {
        src: "/stories/us-irlee/1.webp",
        stage: "/stories/us-irlee/1-stage.webp",
        alt: "Нараагийн дүү Төмөрөө мөсөн дээр сөхрөөд, асгарсан шар савнуудынхаа хоёр хөх тагийг авах гэж байна. Ард нь усны машин.",
        at: "Манай хоёр шар сав худгийн зүг өнхөрч",
        focus: [0.79, 0.5],
        effect: "snow",
        life: [["left", 0.825, 0.32]],
      },
      {
        src: "/stories/us-irlee/2.webp",
        alt: "Гутал засварын мухлагийн цантсан цонхоор Нараа гадаах усны машин руу харж байна. Машины дэргэд хүн зогсоно.",
        at: "Цонхоор шаргал туяа тусаж эхэллээ.",
        focus: [0.62, 0.5],
        life: [["glow", 0.13, 0.1, 0.22], ["blink", 0.325, 0.325, 0.05], ["left", 0.635, 0.43, 0.7]],
      },
      {
        src: "/stories/us-irlee/3.webp",
        alt: "Сургуулийн зааланд Нараа ханын шат өөд авирч, өндөр цонхоор гадаах улаан, хөх гэрэл рүү харж байна.",
        at: "Заалны арын өндөр цонхонд хүрэхийн тулд",
        focus: [0.8, 0.5],
        life: [["blink", 0.857, 0.13, 0.13], ["glow", 0.195, 0.16, 0.1]],
      },
      {
        src: "/stories/us-irlee/4.webp",
        alt: "Лааны гэрэлд үзэмтэй компоттой дөрвөн аяга. Нэгийг нь хүнд өгч байна, ард нь хүмүүс дугаарлажээ.",
        at: "Тогооны дотор ёроолоороо дүүрэн үзэм",
        focus: [0.5, 0.5],
        life: [["flame", 0.478, 0.64, 0.2], ["steam", 0.648, 0.395], ["steam", 0.337, 0.57], ["steam", 0.612, 0.66]],
      },
      {
        src: "/stories/us-irlee/5.webp",
        stage: "/stories/us-irlee/5-stage.webp",
        alt: "Сартай шөнө Нараа, Тайван хоёр цастай төмөр дээвэр дээгүүр мөлхөж байна. Урд нь шар ноосон бээлий.",
        at: "Шөнө дунд өнгөрчээ. Сар яг миний өөдөөс",
        focus: [0.455, 0.5],
        effect: "snow",
        life: [["right", 0.285, 0.29], ["glow", 0.125, 0.29, 0.06], ["glow", 0.86, 0.23, 0.07]],
      },
      {
        src: "/stories/us-irlee/6.webp",
        alt: "Нараа төмөр шүүгээнээс шар оосортой түлхүүр авч байна. Цаана нь усны машин.",
        at: "Би пийшинд нэмж нэг мод хийгээд нөөцийн тэрэг",
        focus: [0.75, 0.5],
        life: [["glow", 0.335, 0.63, 0.08], ["right", 0.325, 0.33, 0.8]],
      },
      {
        src: "/stories/us-irlee/7.webp",
        alt: "Усны машины бүхээгээс харсан цастай өгсүүр гудамж. Хашааны завсраас үхдэлүүд гарч ирж байна, дээр нь автобус.",
        at: "Айлуудын жорлонгийн араас, хагас нээлттэй",
        focus: [0.42, 0.5],
        effect: "snow",
        life: [["flame", 0.13, 0.22, 0.16], ["glow", 0.46, 0.5, 0.2]],
      },
      {
        src: "/stories/us-irlee/8.webp",
        alt: "Цантсан цонхны дэргэд хальс нь сугарсан хуурцаг, харандаа, жижиг хөгжим.",
        at: "Бид түүнийг өвөртөлж ирээд хоёр шөнө",
        focus: [0.48, 0.5],
        life: [["steam", 0.905, 0.37, 1.3], ["glow", 0.62, 0.12, 0.3]],
      },
    ],
  },
  {
    slug: "horio",
    title: "Хорио",
    genre: "Зомби, сүйрэл",
    age: "16+",
    warning: "Цус, үхэл, өвчлөл, хүүхэд аюулд орох үзэгдэлтэй.",
    hook: "Хөдлөх ёсгүй байсан тарваганы эрүү тас тас хийн хаагдах нь нүдэнд нь харагдсаар байлаа.",
    synopsis: [
      "Энэхүү зөгнөлт аймшгийн зохиол нь 2026 оны намар Завхан аймгийн алслагдсан Хөх-Ус суманд тарвагаар дамжин гарсан үл мэдэгдэх өвчний тухай өгүүлнэ. Анх тарваган тахал гэж үзэн хорио цээр тогтоосон ч өвчилсөн хүмүүс нас барсныхаа дараа эргэн босч, амьд хүн рүү дайрч эхэлдэг.",
      "Хорионд хаагдсан сумын төвд мал эмч Ганбат, түүний 10 настай охин Анужин болон хэсэг хүмүүс монголын ширүүн өвлийн дунд хэрхэн амьд үлдэхээр тэмцэж буй тухай гарна. Зохиол дахь сум, дүрүүд бүгд зохиомол болно.",
    ],
    skin: "snow",
    form: "slope",
    door: 2,
    pictures: [
      {
        src: "/stories/horio/1.webp",
        alt: "Ганбат тарваганы нүхний дэргэд өвдөглөж, үхсэн тарвагыг саваагаар хөдөлгөж байна.",
        at: "Давааны энгэрээр уруудаж явахад",
        focus: [0.52, 0.5],
        life: [["right", 0.4, 0.28]],
      },
      {
        src: "/stories/horio/2.webp",
        alt: "Шилэн хаалганы цаана хамгаалалтын хувцастай эмч, орон дээр хэвтэх Дорж гуай.",
        at: "Шөнийн 2 цагийн үед Дорж гуайн",
        focus: [0.5, 0.5],
        life: [["pulse", 0.395, 0.442, 0.1]],
      },
      {
        src: "/stories/horio/3.webp",
        alt: "Дотуур байрны коридорын үзүүрт Лхагва гуай хаалга налан зогсож байна.",
        at: "Дотуур байрны үүдний хаалга онгорхой",
        focus: [0.72, 0.5],
        effect: "lamp",
        life: [["glow", 0.583, 0.09, 0.2]],
      },
      {
        src: "/stories/horio/4.webp",
        alt: "Цасан шуурганы дараа хөлдөж зогссон хүмүүс.",
        at: "11-р сарын эхээр анхны том цасан шуурга",
        focus: [0.62, 0.5],
        effect: "snow",
        life: [["left", 0.615, 0.565, 0.8], ["glow", 0.47, 0.385, 0.05]],
      },
      {
        src: "/stories/horio/5.webp",
        alt: "Ганбат толгод дээрээс дурангаар харж байна. Сартай цасан талд олон зуун хар дүрс зогсоно.",
        at: "Тэр шөнө Ганбат сумын төвийн ардах толгод",
        focus: [0.34, 0.5],
        effect: "snow",
        life: [["right", 0.25, 0.24], ["glow", 0.865, 0.525, 0.07]],
      },
    ],
  },
  {
    slug: "ta-hoyor",
    title: "Та хоёр",
    genre: "Сэтгэл зүйн аймшиг",
    age: "13+",
    warning: "Ойр дотны хүний үхэл, ганцаардал, хүүхэд осолдох тухай гарна.",
    hook: "Битгий ирээрэй. Намайг үхсэн ч битгий ирээрэй.",
    synopsis: [
      "Ээжийг нас барсныг Бат-Очир ах өглөөний дөрвөн цагт утсаар дуулгасан юм. Тэр эхлээд удаан дуугүй байв.",
      "«Сарнай, чи ганцаараа байна уу?»",
      "Хорин дөрвөн жил ээж намайг гэртээ нэг ч удаа дуудаагүй. Хүн ийм хүүхдийнхээ гомдлыг дуусгах гэж ч болов нэг удаа ирэх ёстой гэж би бодсон.",
    ],
    skin: "ice",
    form: "lake",
    door: 3,
    pictures: [
      {
        src: "/stories/ta-hoyor/1.webp",
        alt: "Чихцэлдсэн микроавтобусанд Сарнайн хажуугийн суудал хоосон байна.",
        at: "Машинд хүн дүүрэн байлаа.",
        focus: [0.66, 0.5],
        life: [["left", 0.785, 0.37, 0.7], ["glow", 0.07, 0.1, 0.18]],
      },
      {
        src: "/stories/ta-hoyor/6.webp",
        alt: "Авдран дотор зэрэгцүүлсэн хоёр улаан малгай, хоёуланд нь адилхан түлэгдсэн нүх.",
        at: "Түүний доор бас нэг улаан малгай байсан.",
        focus: [0.58, 0.5],
      },
      {
        src: "/stories/ta-hoyor/7.webp",
        alt: "Сарнай харанхуйд сэрүүн хэвтэнэ. Цаана нь хоосон ор, цантсан цонх.",
        at: "Нэг агшинд би амьсгаагаа түгжив.",
        focus: [0.4, 0.5],
        life: [["flame", 0.46, 0.455, 0.09], ["right", 0.27, 0.53, 0.6]],
      },
      {
        src: "/stories/ta-hoyor/9a.webp",
        tall: "/stories/ta-hoyor/9a-tall.webp",
        alt: "Улаан малгайтай охин мөсөн дээр хэвтэж, мөсний цаанаас өөрийнхөө царайг харж байна.",
        at: "Нар жаргасан. Дараа нь мандсан.",
        focus: [0.68, 0.5],
        life: [["left", 0.505, 0.5]],
      },
      {
        src: "/stories/ta-hoyor/9b.webp",
        alt: "Хөлдсөн нуурын дунд ганц хүн. Эрэг дагуу гэрлүүд эгнэн зогсоно.",
        at: "Би зогсов. Эрэг дээр гэрлүүд",
        focus: [0.3, 0.5],
        effect: "snow",
        life: [["glow", 0.72, 0.49, 0.16], ["glow", 0.45, 0.49, 0.08], ["right", 0.265, 0.42, 0.6]],
      },
    ],
  },
  {
    slug: "gerlee-buu-untraa",
    title: "Гэрлээ бүү унтраа",
    genre: "Богино өгүүллэгүүд",
    age: "16+",
    warning: "Үхэл, хүчирхийлэл, биеийн аймшиг, сэтгэл зүйн дарамттай. Өгүүллэг бүр өөр.",
    hook: "Арван зургаан жанр, арван зургаан аймшгийн өгүүллэг.",
    synopsis: [
      "Арван зургаан жанр, арван зургаан аймшгийн өгүүллэг. Аль нь ч гуравхан минут.",
      "Нэгийг нь уншаад, лаагаа асаалттай үлдээгээрэй.",
    ],
    skin: "candle",
    form: "book",
    door: 4,
    pictures: [],
  },
];

/** The sixteen short stories, in the author's order. Titles come from the text. */
export const PARTS: Part[] = [
  {
    n: 1,
    slug: "noirondoo-yaridag-emegtei",
    genre: "Сэтгэл зүйн аймшиг",
    hook: "Нөхөр маань намайг нойрондоо ярьдаг гэж хэлсэн.",
    pictures: [
      {
        src: "/stories/gerlee/1.webp",
        alt: "Эмэгтэй унтаж байна. Ард нь эрэгтэй чийдэнгийн гэрэлд дэвтэрт бичнэ.",
        at: "Долоо хоногийн дараа тэр дэвтэр авчээ.",
        focus: [0.62, 0.5],
        life: [["glow", 0.644, 0.3, 0.26]],
      },
    ],
  },
  {
    n: 2,
    slug: "dulaan-deel",
    genre: "Ер бусын",
    hook: "Дөчин есөн хоног болсны маргааш өглөө тэр дээлийг дайрч өнгөрөхдөө дулаан байгааг анзаарсан. Дөнгөж сая хүн тайлсан мэт.",
    pictures: [
      {
        src: "/stories/gerlee/2a.webp",
        ratio: 782 / 1640,
        alt: "Хөх дээл өлгүүрт өлгөөтэй.",
        at: "Дамдин нас барснаас хойш дээл нь",
        focus: [0.5, 0.45],
      },
      {
        src: "/stories/gerlee/2b.webp",
        ratio: 782 / 1640,
        alt: "Өлгүүр хоосон. Доор нь нойтон толбо.",
        at: "Оюун өлгүүр рүү харлаа. Дээл алга.",
        focus: [0.5, 0.45],
      },
    ],
  },
  {
    n: 3,
    slug: "margaashiin-chimee",
    genre: "Сүнстэй байшин",
    hook: "Энэ байшинд үхэгсэд амьдардаггүй. Энэ байшинд маргааш амьдардаг.",
  },
  { n: 4, slug: "seter", genre: "Ардын аймшиг", hook: "Жаран жилийн турш малын хорогдол тэг." },
  { n: 5, slug: "zovhi", genre: "Сансрын аймшиг", hook: "Эхний од арван нэгэн жилийн өмнө алга болсон." },
  {
    n: 6,
    slug: "guchin-gurav-dahi-shud",
    genre: "Биеийн аймшиг",
    hook: "Хүн гучин хоёр шүдтэй. Зарим нь цөөн.",
  },
  { n: 7, slug: "garaa-buu-tavi", genre: "Алуурчны", hook: "Бид бүх киног үзсэн болохоор алдаа гаргахгүй гэдэгтээ итгэлтэй байлаа." },
  {
    n: 8,
    slug: "gurvan-udaa-anivchuul",
    genre: "Амьд үлдэх",
    hook: "«Машинаасаа бүү гар» гэж рацаар эмэгтэй хэлэв. «Юу ч болсон, машинаасаа бүү гар.»",
    pictures: [
      {
        src: "/stories/gerlee/8.webp",
        alt: "Ачааны машины бүхээгээс харахад цасан шуурган дунд ногоон гэрэл асаж байна.",
        at: "Тэгээд дахин аслаа. Ногоон.",
        focus: [0.5, 0.5],
        effect: "snow",
        life: [["signal", 0.538, 0.385, 0.2]],
      },
    ],
  },
  {
    n: 9,
    slug: "shuniin-manaachiin-durem",
    genre: "Дүрэмт аймшиг",
    hook: "Энэ дүрмийн жагсаалт яг есөн заалттай. Аравдугаар заалт уншсан бол түүнийг бид бичээгүй.",
    pictures: [
      {
        src: "/stories/gerlee/9.webp",
        tall: "/stories/gerlee/9-tall.webp",
        alt: "Ногоон чийдэнтэй ширээний ард нүүр нь үл харагдах манаач сууна. Өмнө нь гарын үсэгтэй дэвтэр.",
        at: "10. Та үүнийг уншиж байгаа бол 04:00 болж байна.",
        focus: [0.55, 0.5],
        life: [["glow", 0.36, 0.4, 0.24]],
      },
    ],
  },
  { n: 10, slug: "yalagch-uldene", genre: "Үхлийн тоглоом", hook: "Сүүлчийн тоглогч ялагч болно." },
  { n: 11, slug: "material-47", genre: "Олдсон бичлэг", hook: "Камерыг хаягдсан уурхайн амнаас олсон. Эзэмшигч тогтоогдоогүй." },
  { n: 12, slug: "teg-tugrug", genre: "Хотын домог", hook: "Энэ түүхийг чи нэг газар сонссон байх ёстой." },
  { n: 13, slug: "havriin-beltgel", genre: "Зомби, сүйрэл", hook: "Өвөл бид амьдардаг." },
  {
    n: 14,
    slug: "hoishoo-haalgatai-ail",
    genre: "Мангас",
    hook: "Одоор зүг олох. Мориндоо итгэх. Хойшоо хаалгатай айлд хэзээ ч орохгүй байх.",
    pictures: [
      {
        src: "/stories/gerlee/14.webp",
        alt: "Шороон шуурганд дээлтэй хүн зогсож, холын ганц гэрийн улаан хаалга руу харна.",
        at: "Арван наймтай өвөл би тэмээ хайж яваад",
        focus: [0.56, 0.5],
        life: [["flame", 0.735, 0.55, 0.12]],
      },
    ],
  },
  {
    n: 15,
    slug: "hugjimt-hairtsag",
    genre: "Готик",
    hook: "«Шөнө дундаас үүр цайтал зогсоож болохгүй. Хэзээ ч. Хөгжим зогсвол тэр сэрнэ.»",
    pictures: [
      {
        src: "/stories/gerlee/15.webp",
        alt: "Хар лакан хөгжимт хайрцаг. Цаана нь хатагтай хөл нүцгэн шатаар бууж байна.",
        at: "Анхны сар тайван өнгөрлөө.",
        focus: [0.4, 0.5],
        life: [["flame", 0.038, 0.46, 0.22]],
      },
    ],
  },
  {
    n: 16,
    slug: "shuugee-zarna",
    genre: "Нууцлаг аймшиг",
    hook: "Таван хүн. Таван өөр дүүрэг. Найман сар. Бүгд гэрээсээ алга болсон.",
    pictures: [
      {
        src: "/stories/gerlee/16.webp",
        ratio: 760 / 1420,
        alt: "Цэцгэн сийлбэртэй хүрэн шүүгээ. Хаалга нь өчүүхэн онгорхой.",
        at: "Зургууд дээр шүүгээний хаалга өчүүхэн онгорхой",
        focus: [0.5, 0.5],
      },
    ],
  },
];

export const COLLECTION = "gerlee-buu-untraa";

export function storyBySlug(slug: string): Story | undefined {
  return STORIES.find((s) => s.slug === slug);
}

/** What stands in the five niches, left to right. */
export type Exhibit = {
  id: string;
  title: string;
  kind: string;
  hook: string;
  age: string;
  href: string;
  /** For the read time: a story slug and, inside the collection, a part. */
  slug: string;
  part?: number;
  /** What the visitor sees, for people who cannot see the picture. */
  object: string;
};

const part = (n: number) => PARTS[n - 1];

export const EXHIBITS: Exhibit[] = [
  {
    id: "horio",
    title: "Хорио",
    kind: "Зомби, сүйрэл",
    hook: "Тэр шөнө Ганбат удаан унтаж чадсангүй. Хөдлөх ёсгүй байсан тарваганы эрүү тас тас хийн хаагдах нь нүдэнд нь харагдсаар байлаа.",
    age: "16+",
    href: "/zohiol/horio",
    slug: "horio",
    object: "Цантсан, цустай хүрз, чагнуур",
  },
  {
    id: "ta-hoyor",
    title: "Та хоёр",
    kind: "Сэтгэл зүйн аймшиг",
    hook: "Ээж сүүлчийн удаа утсаар ярихдаа надад ч мөн адил хэлсэн юм. Битгий ирээрэй. Намайг үхсэн ч битгий ирээрэй.",
    age: "13+",
    href: "/zohiol/ta-hoyor",
    slug: "ta-hoyor",
    object: "Зүүн чихэн дээрээ адилхан түлэгдсэн нүхтэй хоёр улаан малгай",
  },
  {
    id: "us-irlee",
    title: "Ус ирлээ",
    kind: "Зомби, сүйрэл",
    hook: "Баасан гарагт уг нь манай гудамжинд ус түгээх хуваарь байгаагүй юм. Манай гудамжинд ус ирэхээр хичнээн олон хүн гарч ирж чаддагийг би тэр шөнө үзсэн юм.",
    age: "16+",
    href: "/zohiol/us-irlee",
    slug: "us-irlee",
    object: "Хөлдүү шар усны сав, дээр нь цустай гарын хээ, бариулд нь улаан утас",
  },
  {
    id: "deel",
    title: "Дулаан дээл",
    kind: "Ер бусын",
    hook: part(2).hook,
    age: "16+",
    href: `/zohiol/${COLLECTION}/${part(2).slug}`,
    slug: COLLECTION,
    part: 2,
    object: "Өлгүүрт дэгээтэй хуучин дээл, захаасаа ус дусална",
  },
  {
    id: "hairtsag",
    title: "Хөгжимт хайрцаг",
    kind: "Готик",
    hook: part(15).hook,
    age: "16+",
    href: `/zohiol/${COLLECTION}/${part(15).slug}`,
    slug: COLLECTION,
    part: 15,
    object: "Хар лакан хөгжимт хайрцаг, эргэлдэх бүжигчин",
  },
];
