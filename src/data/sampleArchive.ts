import {
  type ArchiveDataset,
  createEmptySections,
} from '../types/archive';

export const HERO_BANNER_IMAGE = '/src/assets/images/hero_archive_hall_1796711671430.jpg';
export const PORTRAIT_MILES_IMAGE = '/src/assets/images/portrait_miles_verse_1796711673623.jpg';
export const PORTRAIT_DUNE_IMAGE = '/src/assets/images/portrait_dune_heir_1796711675572.jpg';

export function createSampleArchiveDataset(ownerId: string): ArchiveDataset {
  const now = '2026-12-01T00:00:00.000Z';
  const base = {ownerId, createdAt: now, updatedAt: now};

  const mcuSections = createEmptySections();
  mcuSections.overview = {
    content:
      '漫威电影宇宙（Earth-199999）中的彼得·帕克是一位成长于纽约皇后区的高中科学天才。在获得蜘蛛相关超能力后，他经托尼·斯塔克引荐卷入全球与宇宙级事件，并最终在《英雄无归》中以彻底抹去全世界对“彼得·帕克”的记忆为代价，独立承担起真正意义上的蜘蛛侠责任。',
    status: 'verified',
    evidenceLevel: 'primary_work',
    verificationNote: '依据 MCU 主线电影正片整理',
  };
  mcuSections.identity = {
    content:
      '全名：Peter Benjamin Parker（彼得·本杰明·帕克）\n称号：Spider-Man（蜘蛛侠）、Night Monkey（夜猴，欧洲期间临时化名）\n国籍与居住地：美国，纽约市皇后区（后迁居曼哈顿简陋公寓）\n所属连续性：Marvel Cinematic Universe（Earth-199999）',
    status: 'verified',
    evidenceLevel: 'official',
  };
  mcuSections.appearance = {
    content:
      '中等身材、敏捷精瘦的青年形象。服装演变清晰映射其成长阶段：早期自制运动护目镜卫衣战衣 → 斯塔克科技红蓝战衣 → 纳米钢铁蜘蛛战衣（Iron Spider）→ 融合博士魔法与自制缝纫的全新经典红蓝亮面布料战衣。',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };
  mcuSections.personality = {
    content:
      '真诚、话多、富有强烈同理心与科学好奇心。早期极度渴望获得导师认可并融入复仇者联盟；经历梅婶牺牲与多元宇宙危机后，性格迅速沉淀，选择以孤独守护换取挚友奈德与 MJ 的平安未来。',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };
  mcuSections.biography = {
    content:
      '高中时期被放射性蜘蛛咬伤获得超能力，最初以自制装备在皇后区行侠仗义。2016 年受托尼·斯塔克招募参与莱比锡机场内战；此后挫败秃鹫走私外星科技，并随复仇者前往泰坦星对抗灭霸。在“烁灭”回归与托尼牺牲后，彼得遭遇神秘客陷害导致真实身份曝光。为挽回身边人的正常生活，他请求奇异博士施咒，意外撕裂多元宇宙裂缝。与另外两位平行宇宙的彼得·帕克并肩治愈反派后，他主动要求博士让所有人彻底遗忘彼得·帕克，独自开启新的守护篇章。',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };
  mcuSections.powers = {
    content:
      '超人级力量、速度、敏捷性与耐力；墙面吸附能力；被称为“彼得一激灵（Peter Tingle）”的危险预警直觉（蜘蛛感应），在《英雄远征》终战与《英雄无归》星体投射对抗中展现极高敏锐度。',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };
  mcuSections.equipment = {
    content:
      '自研合成蛛丝与机械蛛丝发射器（Web-Shooters）、斯塔克工业系列战衣（早期含 Karen AI 系统）、纳米钢铁蜘蛛战衣（配备机械蜘蛛臂与高空供氧）、后期独立缝制的经典红蓝战衣。',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };
  mcuSections.relationships = {
    content:
      '梅·帕克（抚养人、精神支柱）、托尼·斯塔克（科技与英雄之路导师）、米歇尔·琼斯-沃森 MJ（恋人，后遗忘其身份）、奈德·利兹（挚友）、史蒂芬·斯特兰奇（法术盟友）、雷米宇宙与超凡宇宙的彼得·帕克（多元宇宙同位体兄弟）。',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };
  mcuSections.quotes = {
    content:
      '“当你能做到我所做的事，却没有去做，坏事就会因你而发生。”——《美国队长3：内战》\n“能力越大，责任越大。”——梅·帕克在《蜘蛛侠：英雄无归》中向彼得说出此句，成为该版本的核心转折。',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };
  mcuSections.behindTheScenes = {
    content:
      '由汤姆·赫兰德（Tom Holland）饰演，为索尼影业与漫威影业达成角色共享协议后的首个 MCU 主线版本。造型与早期校园基调深受终极漫画与约翰·休斯青春片启发。',
    status: 'verified',
    evidenceLevel: 'official',
  };
  mcuSections.trivia = {
    content:
      '本版本中直到独立三部曲第三部《英雄无归》才借由梅婶之口首次完整说出“能力越大，责任越大”，标志着“高中成长三部曲”实为该版本完整的起源故事。',
    status: 'partial',
    evidenceLevel: 'community',
  };
  mcuSections.sources = {
    content: '本示例档案依据 MCU 正片作品及 Marvel 官方角色资料整理，其余未填写栏目（如详细剧集/衍生联动）保持待补充状态。',
    status: 'verified',
    evidenceLevel: 'official',
  };

  const raimiSections = createEmptySections();
  raimiSections.overview = {
    content:
      '山姆·雷米执导三部曲（Earth-96283）中的彼得·帕克，是影史最具经典悲剧气质与古典英雄叙事的银幕蜘蛛侠版本。与 MCU 版本不同，本版本的蛛丝源自生理变异产生的有机蛛丝，且核心成长主线围绕本叔的离世、报社摄影生计与个人幸福的艰难取舍展开。',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };
  raimiSections.identity = {
    content:
      '全名：Peter Benjamin Parker（彼得·本杰明·帕克）\n职业：《号角日报》（Daily Bugle）自由摄影师、哥伦比亚大学物理学学生\n所属连续性：Sam Raimi Spider-Man Trilogy（Earth-96283）',
    status: 'verified',
    evidenceLevel: 'official',
  };
  raimiSections.appearance = {
    content:
      '标志性立体银色凸起蛛网纹路红蓝战衣与锐利三角形护目镜片；在《蜘蛛侠3》期间曾受外星共生体附着形成全黑战衣形态。在《英雄无归》中以中年导师姿态再度登场。',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };
  raimiSections.personality = {
    content:
      '内敛、温厚、富有古典责任感与自我牺牲精神。长期在“成为蜘蛛侠”与“拥有普通人生活”之间挣扎，步入中年后化为沉稳克制的长兄型引路人。',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };
  raimiSections.biography = {
    content:
      '在参观基因实验室时被转基因蜘蛛咬伤。因一时赌气放走劫匪间接导致本叔遇害，从此将“能力越大，责任越大”铭刻为一生信条。先后对抗诺曼·奥斯本（绿魔）、奥托·奥克塔维斯（章鱼博士）、沙人与毒液，并历经挚友哈利·奥斯本的决裂与最终和解。多年后因多元宇宙裂缝被传送至 Earth-199999，以过来人身份阻止年轻的 MCU 彼得陷入复仇深渊。',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };
  raimiSections.powers = {
    content:
      '除超人力量、壁虎吸附与蜘蛛感应外，本版本最显著差异在于手腕可自然分泌“有机蛛丝（Organic Webbing）”，无需机械发射装置。',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };
  raimiSections.quotes = {
    content:
      '“能力越大，责任越大。这是我的天赋，也是我的诅咒。我是谁？我是蜘蛛侠。”——《蜘蛛侠》（2002）',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };
  raimiSections.behindTheScenes = {
    content: '由托比·马奎尔（Tobey Maguire）饰演，山姆·雷米执导。2002 年首部电影奠定了现代超级英雄电影的叙事与视觉基石。',
    status: 'verified',
    evidenceLevel: 'official',
  };
  raimiSections.sources = {
    content: '依据山姆·雷米《蜘蛛侠》三部曲（2002–2007）及《蜘蛛侠：英雄无归》（2021）正片整理。',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };

  const milesSections = createEmptySections();
  milesSections.overview = {
    content:
      '迈尔斯·莫拉莱斯（Earth-1610B / 动画蜘蛛宇宙版本）是一位独立于彼得·帕克之外的全新角色身份。生于纽约布鲁克林的非裔拉丁裔少年，热爱涂鸦艺术与音乐。在目睹本宇宙彼得·帕克牺牲后，他从怀疑自己是否配得上这一称号，成长为敢于挑战“既定命运（Canon Events）”的新一代蜘蛛侠。',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };
  milesSections.identity = {
    content:
      '全名：Miles Gonzalo Morales（迈尔斯·贡萨洛·莫拉莱斯）\n重要区分：与 Peter Parker 共享“Spider-Man”称号，但为完全独立的 Character Identity。\n所属连续性：Sony Spider-Verse Animated Continuity（Earth-1610B）',
    status: 'verified',
    evidenceLevel: 'official',
  };
  milesSections.appearance = {
    content:
      '高瘦少年，留自然卷短发。最经典的视觉造型是将彼得·帕克旧战衣以街头涂鸦喷漆改造成黑底红纹战衣，常外搭连帽卫衣、街头夹克与高帮球鞋。',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };
  milesSections.personality = {
    content:
      '敏感、聪慧、富有艺术创造力与反叛精神。既渴望不辜负警官父亲与护士母亲的期待，又拒绝让别人替自己书写人生剧本。',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };
  milesSections.powers = {
    content:
      '除基础蜘蛛能力外，拥有彼得·帕克所不具备的两项独特能力：生物电击（Venom Strike，可吸收并释放高压生物电流）以及光学拟态隐身（Camouflage）。',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };
  milesSections.quotes = {
    content: '“所有人都在告诉我我的故事该怎么写。不，我要走自己的路。”——《蜘蛛侠：纵横宇宙》',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };
  milesSections.behindTheScenes = {
    content: '角色原型由 Brian Michael Bendis 与 Sara Pichelli 于 2011 年漫威漫画创作；蜘蛛宇宙动画版由 Shameik Moore 配音。',
    status: 'verified',
    evidenceLevel: 'official',
  };
  milesSections.sources = {
    content: '依据《蜘蛛侠：平行宇宙》（2018）与《蜘蛛侠：纵横宇宙》（2023）正片及主创资料整理；第三部剧情标记为待补充。',
    status: 'partial',
    evidenceLevel: 'primary_work',
  };

  const paulSections = createEmptySections();
  paulSections.overview = {
    content:
      '丹尼斯·维伦纽瓦电影版《沙丘》中的保罗·厄崔迪，是厄崔迪家族的年轻继承人。在家族遭哈克南与皇帝联手覆灭后，他流亡厄拉科斯沙漠深处融入弗雷曼人，在预知未来与救世主狂热的撕裂中，最终选择饮下生命之水，化身“穆阿迪布（Muad\'Dib）”踏上帝国权力与圣战之路。',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };
  paulSections.identity = {
    content:
      '全名：Paul Atreides（保罗·厄崔迪）\n称号：Muad\'Dib（穆阿迪布）、Usul（乌苏尔）、Lisan al Gaib（天外之音 / 预言救世主）\n家族与出身：卡拉丹（Caladan）厄崔迪公爵之子，母亲杰西卡夫人为贝尼·杰瑟里特姐妹会成员。',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };
  paulSections.appearance = {
    content:
      '深色卷发、轮廓冷峻的少年贵族。随剧情由卡拉丹深墨绿与黑色礼服过渡至厄拉科斯碳灰色蒸馏服（Stillsuit）与粗织沙漠斗篷；在《沙丘2》深度摄入香料后双眼化为弗雷曼标志性的“伊巴德之蓝（Eyes of Ibad）”。',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };
  paulSections.personality = {
    content:
      '克制、敏锐、早熟。初期对姐妹会人为编织的救世主神话怀有深切恐惧，竭力避免预知幻象中的全宇宙圣战；但在目睹北方弗雷曼人遭屠戮与绝境逼迫后，内心逐渐冷酷决断，接受了作为领袖的沉重宿命。',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };
  paulSections.powers = {
    content:
      '受母亲传授的贝尼·杰瑟里特“音言（The Voice）”操控术、超常的肢体与神经控制、顶级近身冷兵器格斗素养，以及饮用生命之水后完全觉醒的跨时空预知能力（Prescience）。',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };
  paulSections.equipment = {
    content:
      '厄崔迪家族公爵印戒、弗雷曼蒸馏服（Stillsuit）、沙虫牙齿磨制的晶刃（Crysknife）、沙虫召唤锤（Thumper）与双钩（Maker Hooks）。',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };
  paulSections.behindTheScenes = {
    content:
      '原著角色由弗兰克·赫伯特（Frank Herbert）于 1965 年同名小说创作；维伦纽瓦电影版由提莫西·查拉梅（Timothée Chalamet）饰演，影像语言强调巨物崇拜与冷峻悲剧宿命感。',
    status: 'verified',
    evidenceLevel: 'official',
  };
  paulSections.sources = {
    content: '依据《沙丘》（2021）与《沙丘2》（2024）电影正片整理；原著《沙丘救世主》后续线与大卫·林奇 1984 版本需作为独立连续性版本另行建档。',
    status: 'verified',
    evidenceLevel: 'primary_work',
  };

  return {
    franchises: [
      {
        ...base,
        id: 'fran_spider_man',
        nameZh: '蜘蛛侠系列',
        nameEn: 'Spider-Man',
        description: '横跨漫画、真人电影、动画电影与电子游戏的经典跨媒体超级英雄 IP，拥有极其丰富的平行宇宙与多版本传承。',
        isSample: true,
      },
      {
        ...base,
        id: 'fran_dune',
        nameZh: '沙丘系列',
        nameEn: 'Dune',
        description: '弗兰克·赫伯特创立的史诗科幻世界观，涵盖文学原著与多代电影剧集改编。',
        isSample: true,
      },
    ],
    universes: [
      {
        ...base,
        id: 'univ_mcu',
        franchiseId: 'fran_spider_man',
        nameZh: '漫威电影宇宙',
        nameEn: 'Marvel Cinematic Universe',
        designation: 'Earth-199999',
        description: '由漫威影业构建的共享电影与剧集主宇宙。',
        isSample: true,
      },
      {
        ...base,
        id: 'univ_raimi',
        franchiseId: 'fran_spider_man',
        nameZh: '雷米蜘蛛侠宇宙',
        nameEn: 'Sam Raimi Spider-Man Universe',
        designation: 'Earth-96283',
        description: '2002–2007 年山姆·雷米三部曲所属的经典独立宇宙。',
        isSample: true,
      },
      {
        ...base,
        id: 'univ_spiderverse_1610b',
        franchiseId: 'fran_spider_man',
        nameZh: '蜘蛛宇宙动画主世界',
        nameEn: 'Spider-Verse Animated Reality',
        designation: 'Earth-1610B',
        description: '索尼动画《蜘蛛宇宙》系列中迈尔斯·莫拉莱斯所在的布鲁克林主世界。',
        isSample: true,
      },
      {
        ...base,
        id: 'univ_dune_villeneuve',
        franchiseId: 'fran_dune',
        nameZh: '沙丘电影宇宙（维伦纽瓦版）',
        nameEn: 'Dune Film Continuity',
        designation: '10191 AG',
        description: '丹尼斯·维伦纽瓦执导的当代大银幕《沙丘》连续性。',
        isSample: true,
      },
    ],
    continuities: [
      {
        ...base,
        id: 'cont_mcu_sacred',
        franchiseId: 'fran_spider_man',
        universeId: 'univ_mcu',
        name: 'MCU Sacred Timeline',
        medium: 'Film',
        description: '漫威影业与索尼共享的真人电影主线连续性。',
        isSample: true,
      },
      {
        ...base,
        id: 'cont_raimi_trilogy',
        franchiseId: 'fran_spider_man',
        universeId: 'univ_raimi',
        name: 'Raimi Trilogy Continuity',
        medium: 'Film',
        description: '托比·马奎尔版蜘蛛侠三部曲及多元宇宙联动线。',
        isSample: true,
      },
      {
        ...base,
        id: 'cont_spiderverse',
        franchiseId: 'fran_spider_man',
        universeId: 'univ_spiderverse_1610b',
        name: 'Spider-Verse Animated Continuity',
        medium: 'Animation',
        description: '动画电影《平行宇宙》《纵横宇宙》连续性。',
        isSample: true,
      },
      {
        ...base,
        id: 'cont_dune_films',
        franchiseId: 'fran_dune',
        universeId: 'univ_dune_villeneuve',
        name: 'Villeneuve Film Adaptation',
        medium: 'Film',
        description: '2021 与 2024 两部曲构建的银幕改编线，与原著小说独立建档。',
        isSample: true,
      },
    ],
    characters: [
      {
        ...base,
        id: 'char_peter_parker',
        canonicalNameZh: '彼得·帕克',
        canonicalNameEn: 'Peter Parker',
        originalName: 'Peter Benjamin Parker',
        primaryFranchiseId: 'fran_spider_man',
        mantleOrTitle: 'Spider-Man / 蜘蛛侠',
        summary: '在多元宇宙中拥有数十种独立演绎的核心英雄身份，不同版本间经历、能力来源与人际关系绝不混淆。',
        isSample: true,
      },
      {
        ...base,
        id: 'char_miles_morales',
        canonicalNameZh: '迈尔斯·莫拉莱斯',
        canonicalNameEn: 'Miles Morales',
        originalName: 'Miles Gonzalo Morales',
        primaryFranchiseId: 'fran_spider_man',
        mantleOrTitle: 'Spider-Man / 新一代蜘蛛侠',
        summary: '与彼得·帕克共享蜘蛛侠称号但完全独立的人物身份，成长于布鲁克林的年轻艺术家与守护者。',
        isSample: true,
      },
      {
        ...base,
        id: 'char_paul_atreides',
        canonicalNameZh: '保罗·厄崔迪',
        canonicalNameEn: 'Paul Atreides',
        originalName: 'Paul Atreides',
        primaryFranchiseId: 'fran_dune',
        mantleOrTitle: 'Muad\'Dib / 穆阿迪布',
        summary: '厄崔迪公爵之子，在沙漠星球厄拉科斯的残酷政治与预言漩涡中崛起为传奇领袖。',
        isSample: true,
      },
    ],
    characterVersions: [
      {
        ...base,
        id: 'ver_peter_mcu',
        characterId: 'char_peter_parker',
        accessionCode: 'ARC-SP-199999',
        versionLabel: 'MCU Version',
        displayNameZh: '彼得·帕克',
        displayNameEn: 'Peter Parker',
        originalName: 'Peter Benjamin Parker',
        franchiseId: 'fran_spider_man',
        universeId: 'univ_mcu',
        continuityId: 'cont_mcu_sacred',
        firstAppearanceWorkId: 'work_civil_war',
        primaryMedium: 'Film',
        portraitUrl: '',
        portraitCaption: 'MCU 档案版式占位（可在画廊上传或添加带来源授权的剧照）',
        speciesIds: ['spec_human_mutated'],
        organizationIds: ['org_avengers'],
        creatorIds: ['cre_stan_lee', 'cre_steve_ditko'],
        performerIds: ['perf_tom_holland'],
        sourceIds: ['src_marvel_peter_mcu', 'src_nwh_primary'],
        sections: mcuSections,
        manuallyEditedSections: [],
        verificationStatus: 'sample',
        isSample: true,
      },
      {
        ...base,
        id: 'ver_peter_raimi',
        characterId: 'char_peter_parker',
        accessionCode: 'ARC-SP-96283',
        versionLabel: 'Raimi Trilogy Version',
        displayNameZh: '彼得·帕克',
        displayNameEn: 'Peter Parker',
        originalName: 'Peter Benjamin Parker',
        franchiseId: 'fran_spider_man',
        universeId: 'univ_raimi',
        continuityId: 'cont_raimi_trilogy',
        firstAppearanceWorkId: 'work_raimi_2002',
        primaryMedium: 'Film',
        portraitUrl: '',
        portraitCaption: '雷米三部曲档案版式占位（独立于 MCU 连续性）',
        speciesIds: ['spec_human_mutated'],
        organizationIds: ['org_daily_bugle'],
        creatorIds: ['cre_stan_lee', 'cre_steve_ditko', 'cre_sam_raimi'],
        performerIds: ['perf_tobey_maguire'],
        sourceIds: ['src_raimi_2002_primary', 'src_nwh_primary'],
        sections: raimiSections,
        manuallyEditedSections: [],
        verificationStatus: 'sample',
        isSample: true,
      },
      {
        ...base,
        id: 'ver_miles_spiderverse',
        characterId: 'char_miles_morales',
        accessionCode: 'ARC-MM-1610B',
        versionLabel: 'Spider-Verse Animated Version',
        displayNameZh: '迈尔斯·莫拉莱斯',
        displayNameEn: 'Miles Morales',
        originalName: 'Miles Gonzalo Morales',
        franchiseId: 'fran_spider_man',
        universeId: 'univ_spiderverse_1610b',
        continuityId: 'cont_spiderverse',
        firstAppearanceWorkId: 'work_itsv',
        primaryMedium: 'Animation',
        portraitUrl: PORTRAIT_MILES_IMAGE,
        portraitCaption: '馆藏概念肖像 · 迈尔斯·莫拉莱斯（示例艺术图）',
        speciesIds: ['spec_human_mutated'],
        organizationIds: ['org_brooklyn_visions'],
        creatorIds: ['cre_bendis'],
        performerIds: ['perf_shameik_moore'],
        sourceIds: ['src_itsv_primary'],
        sections: milesSections,
        manuallyEditedSections: [],
        verificationStatus: 'sample',
        isSample: true,
      },
      {
        ...base,
        id: 'ver_paul_villeneuve',
        characterId: 'char_paul_atreides',
        accessionCode: 'ARC-DN-10191',
        versionLabel: 'Villeneuve Film Version',
        displayNameZh: '保罗·厄崔迪',
        displayNameEn: 'Paul Atreides',
        originalName: 'Paul Atreides',
        franchiseId: 'fran_dune',
        universeId: 'univ_dune_villeneuve',
        continuityId: 'cont_dune_films',
        firstAppearanceWorkId: 'work_dune_1',
        primaryMedium: 'Film',
        portraitUrl: PORTRAIT_DUNE_IMAGE,
        portraitCaption: '馆藏概念肖像 · 厄拉科斯沙漠继承人（示例艺术图）',
        speciesIds: ['spec_human'],
        organizationIds: ['org_house_atreides', 'org_fremen'],
        creatorIds: ['cre_frank_herbert', 'cre_denis_villeneuve'],
        performerIds: ['perf_timothee'],
        sourceIds: ['src_dune_primary'],
        sections: paulSections,
        manuallyEditedSections: [],
        verificationStatus: 'sample',
        isSample: true,
      },
    ],
    aliases: [
      {...base, id: 'ali_1', characterId: 'char_peter_parker', versionId: 'ver_peter_mcu', name: 'Spider-Man', kind: 'codename'},
      {...base, id: 'ali_2', characterId: 'char_peter_parker', versionId: 'ver_peter_mcu', name: 'Night Monkey / 夜猴', kind: 'nickname'},
      {...base, id: 'ali_3', characterId: 'char_peter_parker', versionId: 'ver_peter_raimi', name: 'Friendly Neighborhood Spider-Man', kind: 'title'},
      {...base, id: 'ali_4', characterId: 'char_miles_morales', versionId: 'ver_miles_spiderverse', name: 'Spider-Man (Earth-1610B)', kind: 'codename'},
      {...base, id: 'ali_5', characterId: 'char_paul_atreides', versionId: 'ver_paul_villeneuve', name: 'Muad\'Dib / 穆阿迪布', kind: 'title'},
      {...base, id: 'ali_6', characterId: 'char_paul_atreides', versionId: 'ver_paul_villeneuve', name: 'Lisan al Gaib / 天外之音', kind: 'title'},
    ],
    works: [
      {
        ...base,
        id: 'work_civil_war',
        franchiseId: 'fran_spider_man',
        universeId: 'univ_mcu',
        continuityId: 'cont_mcu_sacred',
        titleZh: '美国队长3：内战',
        titleEn: 'Captain America: Civil War',
        workType: 'Film',
        releaseYear: '2016',
        synopsis: '复仇者联盟因《索科维亚协议》产生分裂，托尼·斯塔克前往纽约皇后区招募初出茅庐的彼得·帕克首次登上 MCU 银幕。',
        creatorIds: ['cre_stan_lee'],
        isSample: true,
      },
      {
        ...base,
        id: 'work_nwh',
        franchiseId: 'fran_spider_man',
        universeId: 'univ_mcu',
        continuityId: 'cont_mcu_sacred',
        titleZh: '蜘蛛侠：英雄无归',
        titleEn: 'Spider-Man: No Way Home',
        workType: 'Film',
        releaseYear: '2021',
        synopsis: '身份暴露的 MCU 彼得·帕克在奇异博士咒语失控后迎来跨宇宙访客，与雷米宇宙及超凡宇宙的同位体并肩作战。',
        creatorIds: ['cre_stan_lee'],
        isSample: true,
      },
      {
        ...base,
        id: 'work_raimi_2002',
        franchiseId: 'fran_spider_man',
        universeId: 'univ_raimi',
        continuityId: 'cont_raimi_trilogy',
        titleZh: '蜘蛛侠（2002）',
        titleEn: 'Spider-Man',
        workType: 'Film',
        releaseYear: '2002',
        synopsis: '山姆·雷米执导的经典开篇，讲述彼得·帕克获得能力、痛失本叔并与绿魔首次交锋的起源史诗。',
        creatorIds: ['cre_sam_raimi'],
        isSample: true,
      },
      {
        ...base,
        id: 'work_itsv',
        franchiseId: 'fran_spider_man',
        universeId: 'univ_spiderverse_1610b',
        continuityId: 'cont_spiderverse',
        titleZh: '蜘蛛侠：平行宇宙',
        titleEn: 'Spider-Man: Into the Spider-Verse',
        workType: 'Animation',
        releaseYear: '2018',
        synopsis: '布鲁克林少年迈尔斯·莫拉莱斯在平行宇宙对撞机事件中觉醒能力，携手多位跨维度蜘蛛侠成长为真正的守护者。',
        creatorIds: ['cre_bendis'],
        isSample: true,
      },
      {
        ...base,
        id: 'work_dune_1',
        franchiseId: 'fran_dune',
        universeId: 'univ_dune_villeneuve',
        continuityId: 'cont_dune_films',
        titleZh: '沙丘',
        titleEn: 'Dune: Part One',
        workType: 'Film',
        releaseYear: '2021',
        synopsis: '厄崔迪家族奉皇帝之命接管沙漠星球厄拉科斯，却落入哈克南与帝国的致命陷阱，保罗与母亲被迫遁入茫茫沙海。',
        creatorIds: ['cre_frank_herbert', 'cre_denis_villeneuve'],
        isSample: true,
      },
      {
        ...base,
        id: 'work_dune_2',
        franchiseId: 'fran_dune',
        universeId: 'univ_dune_villeneuve',
        continuityId: 'cont_dune_films',
        titleZh: '沙丘2',
        titleEn: 'Dune: Part Two',
        workType: 'Film',
        releaseYear: '2024',
        synopsis: '保罗在弗雷曼人中学会驾驭沙虫，最终饮下生命之水觉醒完整预知视野，率军颠覆帝国格局。',
        creatorIds: ['cre_frank_herbert', 'cre_denis_villeneuve'],
        isSample: true,
      },
    ],
    workUnits: [
      {
        ...base,
        id: 'unit_nwh_act3',
        workId: 'work_nwh',
        unitType: 'Chapter / Act',
        unitNumber: 'Act III',
        title: '自由女神像三代同框决战',
        releaseDate: '2021-12-17',
        summary: '三位来自不同连续性的彼得·帕克首次协同作战并完成各自的心理救赎。',
      },
      {
        ...base,
        id: 'unit_dune2_water',
        workId: 'work_dune_2',
        unitType: 'Scene / Sequence',
        unitNumber: 'Act II',
        title: '南行饮下生命之水',
        releaseDate: '2024-03-01',
        summary: '保罗迈过不可逆转的节点，觉醒贯通祖先记忆与未来脉络的预知能力。',
      },
    ],
    appearances: [
      {...base, id: 'app_1', versionId: 'ver_peter_mcu', workId: 'work_civil_war', workUnitId: '', performerId: 'perf_tom_holland', role: 'Supporting / Debut', notes: '首次登场于 MCU 莱比锡机场大战', sourceIds: ['src_marvel_peter_mcu']},
      {...base, id: 'app_2', versionId: 'ver_peter_mcu', workId: 'work_nwh', workUnitId: 'unit_nwh_act3', performerId: 'perf_tom_holland', role: 'Protagonist', notes: '核心主角，最终选择独立承担英雄使命', sourceIds: ['src_nwh_primary']},
      {...base, id: 'app_3', versionId: 'ver_peter_raimi', workId: 'work_raimi_2002', workUnitId: '', performerId: 'perf_tobey_maguire', role: 'Protagonist / Debut', notes: '雷米宇宙首次登场', sourceIds: ['src_raimi_2002_primary']},
      {...base, id: 'app_4', versionId: 'ver_peter_raimi', workId: 'work_nwh', workUnitId: 'unit_nwh_act3', performerId: 'perf_tobey_maguire', role: 'Supporting (Multiverse)', notes: '作为跨宇宙年长导师援助 MCU 彼得', sourceIds: ['src_nwh_primary']},
      {...base, id: 'app_5', versionId: 'ver_miles_spiderverse', workId: 'work_itsv', workUnitId: '', performerId: 'perf_shameik_moore', role: 'Protagonist / Debut', notes: '完成“信仰之跃”成为布鲁克林新一代蜘蛛侠', sourceIds: ['src_itsv_primary']},
      {...base, id: 'app_6', versionId: 'ver_paul_villeneuve', workId: 'work_dune_1', workUnitId: '', performerId: 'perf_timothee', role: 'Protagonist / Debut', notes: '家族覆灭与流亡开端', sourceIds: ['src_dune_primary']},
      {...base, id: 'app_7', versionId: 'ver_paul_villeneuve', workId: 'work_dune_2', workUnitId: 'unit_dune2_water', performerId: 'perf_timothee', role: 'Protagonist', notes: '正式加冕穆阿迪布', sourceIds: ['src_dune_primary']},
    ],
    relationships: [
      {
        ...base,
        id: 'rel_1',
        sourceVersionId: 'ver_peter_mcu',
        targetVersionId: 'ver_peter_raimi',
        targetDisplayName: '彼得·帕克（雷米三部曲版）',
        relationType: '多元宇宙同位体 / 精神导师',
        description: '在自由女神像之战中，雷米版彼得亲手拦下盛怒中的 MCU 彼得，阻止其杀死绿魔，以自身惨痛经历点醒了这位年轻的同位体。',
        sourceIds: ['src_nwh_primary'],
      },
      {
        ...base,
        id: 'rel_2',
        sourceVersionId: 'ver_peter_mcu',
        targetVersionId: '',
        targetDisplayName: 'Tony Stark / 托尼·斯塔克（MCU）',
        relationType: '导师与父辈象征',
        description: '发掘彼得并为其打造多代战衣，其牺牲深刻影响了彼得在后终局时代的成长轨迹。',
        sourceIds: ['src_marvel_peter_mcu'],
      },
      {
        ...base,
        id: 'rel_3',
        sourceVersionId: 'ver_miles_spiderverse',
        targetVersionId: '',
        targetDisplayName: 'Peter B. Parker（Earth-616B）',
        relationType: '跨宇宙导师',
        description: '颓废却温柔的异世界彼得，带领迈尔斯迈出成为蜘蛛侠的第一步。',
        sourceIds: ['src_itsv_primary'],
      },
      {
        ...base,
        id: 'rel_4',
        sourceVersionId: 'ver_paul_villeneuve',
        targetVersionId: '',
        targetDisplayName: 'Chani / 契妮',
        relationType: '挚爱与良知镜像',
        description: '弗雷曼战士契妮爱上的是拒绝神化的保罗，也是唯一质疑其救世主神权道路的人。',
        sourceIds: ['src_dune_primary'],
      },
    ],
    timelineEvents: [
      {
        ...base,
        id: 'tl_1',
        versionId: 'ver_peter_mcu',
        workId: 'work_civil_war',
        locationId: 'loc_queens',
        orderIndex: 1,
        eraOrDate: '2016',
        title: '受托尼·斯塔克招募并参与机场之战',
        description: '在纽约皇后区公寓中获赠全新战衣，初次与复仇者阵营交锋。',
        sourceIds: ['src_marvel_peter_mcu'],
      },
      {
        ...base,
        id: 'tl_2',
        versionId: 'ver_peter_mcu',
        workId: 'work_nwh',
        locationId: 'loc_nyc',
        orderIndex: 2,
        eraOrDate: '2024',
        title: '选择令全世界遗忘“彼得·帕克”',
        description: '多元宇宙裂缝危机平息后，甘愿承受彻底孤独以保全挚爱之人的正常人生。',
        sourceIds: ['src_nwh_primary'],
      },
      {
        ...base,
        id: 'tl_3',
        versionId: 'ver_peter_raimi',
        workId: 'work_raimi_2002',
        locationId: 'loc_nyc',
        orderIndex: 1,
        eraOrDate: '2002',
        title: '本叔遇害与蜘蛛侠誓言',
        description: '在失去本叔后真正领悟责任含义，开启守护纽约之路。',
        sourceIds: ['src_raimi_2002_primary'],
      },
      {
        ...base,
        id: 'tl_4',
        versionId: 'ver_miles_spiderverse',
        workId: 'work_itsv',
        locationId: 'loc_brooklyn',
        orderIndex: 1,
        eraOrDate: '2018',
        title: '“信仰之跃（Leap of Faith）”',
        description: '打破内心怀疑，身着自制黑红涂鸦战衣从摩天大楼纵身跃下，掌控能力。',
        sourceIds: ['src_itsv_primary'],
      },
      {
        ...base,
        id: 'tl_5',
        versionId: 'ver_paul_villeneuve',
        workId: 'work_dune_2',
        locationId: 'loc_arrakis',
        orderIndex: 1,
        eraOrDate: '10191 AG',
        title: '驾驭沙虫并饮下生命之水',
        description: '通过弗雷曼成人礼并承担救世主身份，最终在阿拉肯决战击败菲德-罗萨。',
        sourceIds: ['src_dune_primary'],
      },
    ],
    organizations: [
      {...base, id: 'org_avengers', universeId: 'univ_mcu', nameZh: '复仇者联盟', nameEn: 'Avengers', description: 'MCU 地球最强英雄联盟。'},
      {...base, id: 'org_daily_bugle', universeId: 'univ_raimi', nameZh: '号角日报', nameEn: 'Daily Bugle', description: 'J·乔纳·詹姆森主编的纽约老牌报社。'},
      {...base, id: 'org_brooklyn_visions', universeId: 'univ_spiderverse_1610b', nameZh: '布鲁克林远景学院', nameEn: 'Brooklyn Visions Academy', description: '迈尔斯就读的纽约寄宿中学。'},
      {...base, id: 'org_house_atreides', universeId: 'univ_dune_villeneuve', nameZh: '厄崔迪家族', nameEn: 'House Atreides', description: '以荣誉与忠诚闻名的宇航兰兹拉德大家族。'},
      {...base, id: 'org_fremen', universeId: 'univ_dune_villeneuve', nameZh: '弗雷曼人', nameEn: 'Fremen', description: '厄拉科斯深漠中坚韧而神秘的原住民战士。'},
    ],
    species: [
      {...base, id: 'spec_human_mutated', universeId: 'univ_mcu', nameZh: '基因变异人类', nameEn: 'Human Mutate', description: '因外界辐射或基因蜘蛛改造而获得超常生理机能的人类。'},
      {...base, id: 'spec_human', universeId: 'univ_dune_villeneuve', nameZh: '人类（经过姐妹会基因培育）', nameEn: 'Human', description: '经过数千年严密血统与精神训练的未来人类。'},
    ],
    abilities: [
      {...base, id: 'ab_1', versionId: 'ver_peter_mcu', name: '蜘蛛感应（Peter Tingle）', category: '感知能力', description: '对潜伏危险的本能预警，可在闭眼状态下躲避无人机密集火力。', sourceIds: ['src_marvel_peter_mcu']},
      {...base, id: 'ab_2', versionId: 'ver_peter_mcu', name: '超人级力量与墙面吸附', category: '生理素质', description: '徒手接住冬兵机械臂、拉住分裂渡轮并攀附任意表面。', sourceIds: ['src_marvel_peter_mcu']},
      {...base, id: 'ab_3', versionId: 'ver_peter_raimi', name: '有机蛛丝分泌', category: '生理变异', description: '手腕腺体直接喷射高韧性有机蛛丝，是雷米版区别于机械发射版的核心设定。', sourceIds: ['src_raimi_2002_primary']},
      {...base, id: 'ab_4', versionId: 'ver_miles_spiderverse', name: '生物电击（Venom Strike）', category: '独特超能力', description: '释放麻痹与破坏性生物电流，可用于战斗与能量过载。', sourceIds: ['src_itsv_primary']},
      {...base, id: 'ab_5', versionId: 'ver_miles_spiderverse', name: '光学拟态隐身', category: '独特超能力', description: '使身体与环境视觉融合，实现潜行与突袭。', sourceIds: ['src_itsv_primary']},
      {...base, id: 'ab_6', versionId: 'ver_paul_villeneuve', name: '音言（The Voice）', category: '精神操控', description: '通过特定声频精准下达潜意识指令，迫使目标无条件服从。', sourceIds: ['src_dune_primary']},
      {...base, id: 'ab_7', versionId: 'ver_paul_villeneuve', name: '跨时空预知视野', category: '感知能力', description: '在香料与生命之水催化下洞悉多条未来分支与血脉记忆。', sourceIds: ['src_dune_primary']},
    ],
    equipment: [
      {...base, id: 'eq_1', versionId: 'ver_peter_mcu', name: '自研机械蛛丝发射器', category: '核心装备', description: '彼得自主合成的超高张力化学蛛丝配方与腕部发射装置。', sourceIds: ['src_marvel_peter_mcu']},
      {...base, id: 'eq_2', versionId: 'ver_peter_mcu', name: '经典手缝红蓝战衣（Final Swing Suit）', category: '战衣', description: '告别斯塔克科技后独立缝制的新战衣，象征回归草根英雄初心。', sourceIds: ['src_nwh_primary']},
      {...base, id: 'eq_3', versionId: 'ver_paul_villeneuve', name: '晶刃（Crysknife）', category: '近战武器', description: '以沙虫獠牙打磨的弗雷曼神圣短刃。', sourceIds: ['src_dune_primary']},
      {...base, id: 'eq_4', versionId: 'ver_paul_villeneuve', name: '弗雷曼蒸馏服（Stillsuit）', category: '生存装备', description: '高效循环体液水分的沙漠生存护甲。', sourceIds: ['src_dune_primary']},
    ],
    locations: [
      {...base, id: 'loc_queens', universeId: 'univ_mcu', nameZh: '纽约皇后区', nameEn: 'Queens, New York', description: 'MCU 彼得·帕克的成长街区。'},
      {...base, id: 'loc_nyc', universeId: 'univ_raimi', nameZh: '纽约市', nameEn: 'New York City', description: '蜘蛛侠守护的核心都市。'},
      {...base, id: 'loc_brooklyn', universeId: 'univ_spiderverse_1610b', nameZh: '布鲁克林', nameEn: 'Brooklyn', description: '迈尔斯·莫拉莱斯的家园与街头艺术舞台。'},
      {...base, id: 'loc_arrakis', universeId: 'univ_dune_villeneuve', nameZh: '厄拉科斯（沙丘星）', nameEn: 'Arrakis', description: '全宇宙唯一盛产香料美琅脂的沙漠星球。'},
    ],
    creators: [
      {...base, id: 'cre_stan_lee', name: 'Stan Lee', role: 'Co-Creator / Writer', notes: '漫威蜘蛛侠联合创作者'},
      {...base, id: 'cre_steve_ditko', name: 'Steve Ditko', role: 'Co-Creator / Artist', notes: '蜘蛛侠经典视觉与战衣设计者'},
      {...base, id: 'cre_sam_raimi', name: 'Sam Raimi', role: 'Film Director', notes: '2002–2007 蜘蛛侠三部曲导演'},
      {...base, id: 'cre_bendis', name: 'Brian Michael Bendis & Sara Pichelli', role: 'Co-Creators', notes: '迈尔斯·莫拉莱斯创作者'},
      {...base, id: 'cre_frank_herbert', name: 'Frank Herbert', role: 'Original Novelist', notes: '1965 年《沙丘》原著作者'},
      {...base, id: 'cre_denis_villeneuve', name: 'Denis Villeneuve', role: 'Film Director', notes: '2021/2024《沙丘》电影导演'},
    ],
    performers: [
      {...base, id: 'perf_tom_holland', name: 'Tom Holland', medium: 'Live-Action Film', notes: 'MCU 彼得·帕克饰演者'},
      {...base, id: 'perf_tobey_maguire', name: 'Tobey Maguire', medium: 'Live-Action Film', notes: '雷米三部曲彼得·帕克饰演者'},
      {...base, id: 'perf_shameik_moore', name: 'Shameik Moore', medium: 'Voice Acting', notes: '蜘蛛宇宙动画版迈尔斯配音'},
      {...base, id: 'perf_timothee', name: 'Timothée Chalamet', medium: 'Live-Action Film', notes: '维伦纽瓦版保罗·厄崔迪饰演者'},
    ],
    sources: [
      {
        ...base,
        id: 'src_marvel_peter_mcu',
        title: 'Marvel Official — Spider-Man (Peter Parker) On Screen Profile',
        url: 'https://www.marvel.com/characters/spider-man-peter-parker/on-screen',
        sourceType: 'official',
        credibility: 'verified',
        notes: '漫威官方网站 MCU 银幕档案',
        accessedAt: '2026-12-01',
      },
      {
        ...base,
        id: 'src_nwh_primary',
        title: 'Spider-Man: No Way Home (2021) — Primary Film Work',
        url: 'https://www.imdb.com/title/tt10872600/',
        sourceType: 'primary_work',
        credibility: 'primary',
        notes: '原作电影正片依据',
        accessedAt: '2026-12-01',
      },
      {
        ...base,
        id: 'src_raimi_2002_primary',
        title: 'Spider-Man (2002) — Directed by Sam Raimi',
        url: 'https://www.imdb.com/title/tt0145487/',
        sourceType: 'primary_work',
        credibility: 'primary',
        notes: '雷米版首部正片依据',
        accessedAt: '2026-12-01',
      },
      {
        ...base,
        id: 'src_itsv_primary',
        title: 'Spider-Man: Into the Spider-Verse (2018)',
        url: 'https://www.imdb.com/title/tt4633694/',
        sourceType: 'primary_work',
        credibility: 'primary',
        notes: '蜘蛛宇宙动画首部正片依据',
        accessedAt: '2026-12-01',
      },
      {
        ...base,
        id: 'src_dune_primary',
        title: 'Dune: Part One (2021) & Part Two (2024)',
        url: 'https://www.imdb.com/title/tt15239678/',
        sourceType: 'primary_work',
        credibility: 'primary',
        notes: '维伦纽瓦版电影正片依据',
        accessedAt: '2026-12-01',
      },
    ],
    mediaAssets: [
      {
        ...base,
        id: 'med_miles_1',
        versionId: 'ver_miles_spiderverse',
        workId: 'work_itsv',
        category: 'portrait',
        url: PORTRAIT_MILES_IMAGE,
        title: '布鲁克林街头概念肖像',
        caption: '迈尔斯·莫拉莱斯 — 当代画册风馆藏肖像（示例视觉）',
        sourceAttribution: 'Character Archive Original Exhibition Plate',
        copyrightNotice: '仅限个人档案馆示例展示',
      },
      {
        ...base,
        id: 'med_paul_1',
        versionId: 'ver_paul_villeneuve',
        workId: 'work_dune_2',
        category: 'portrait',
        url: PORTRAIT_DUNE_IMAGE,
        title: '厄拉科斯暮光肖像',
        caption: '保罗·厄崔迪 — 蒸馏服与粗织沙漠斗篷（示例视觉）',
        sourceAttribution: 'Character Archive Original Exhibition Plate',
        copyrightNotice: '仅限个人档案馆示例展示',
      },
      {
        ...base,
        id: 'med_paul_2',
        versionId: 'ver_paul_villeneuve',
        workId: 'work_dune_1',
        category: 'era',
        url: HERO_BANNER_IMAGE,
        title: '档案馆阅读室陈列氛围参考',
        caption: '私人电影资料馆陈列意象',
        sourceAttribution: 'Character Archive Interior Study',
        copyrightNotice: '仅限个人档案馆示例展示',
      },
    ],
    collections: [
      {
        ...base,
        id: 'col_tragic_heirs',
        name: '宿命与孤勇者',
        description: '在巨大责任与个人幸福间做出沉重抉择的经典银幕人物。',
        versionIds: ['ver_peter_mcu', 'ver_paul_villeneuve'],
      },
      {
        ...base,
        id: 'col_spider_multiverse',
        name: '蜘蛛多元宇宙考据册',
        description: '横向对比不同连续性与不同继承者的蜘蛛侠版本档案。',
        versionIds: ['ver_peter_mcu', 'ver_peter_raimi', 'ver_miles_spiderverse'],
      },
    ],
    userNotes: [
      {
        ...base,
        id: 'note_ver_paul_villeneuve',
        versionId: 'ver_paul_villeneuve',
        isFavorite: true,
        isSaved: true,
        rating: 5,
        personalTags: ['科幻史诗', '悲剧英雄', '视觉巅峰'],
        notes: '维伦纽瓦用极具压迫感的构图呈现了保罗从怀疑预言到主动接管神权的冷酷转折，值得与 1965 原著版拆分成独立版本做深度对照。',
        cardMotto: '“恐惧是思维的杀手。”',
        privateImageUrls: [],
      },
      {
        ...base,
        id: 'note_ver_miles_spiderverse',
        versionId: 'ver_miles_spiderverse',
        isFavorite: true,
        isSaved: true,
        rating: 5,
        personalTags: ['动画美学', '成长弧光', '独立身份'],
        notes: '最出色的角色传承样本：既致敬彼得·帕克的精神，又从能力、家庭文化与视觉语言上完全立住了独立人格。',
        cardMotto: '“那是一次信仰之跃。”',
        privateImageUrls: [],
      },
      {
        ...base,
        id: 'note_ver_peter_mcu',
        versionId: 'ver_peter_mcu',
        isFavorite: false,
        isSaved: true,
        rating: 4.5,
        personalTags: ['MCU', '三部曲成长'],
        notes: '结尾手缝经典战衣搬进简陋公寓的一幕，真正完成了从少年学徒到独立蜘蛛侠的蜕变。',
        cardMotto: '“以遗忘换取挚爱的自由。”',
        privateImageUrls: [],
      },
    ],
  };
}
