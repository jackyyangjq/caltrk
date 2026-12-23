/* ── 食物库（权威副本在 OneDrive calorie-tracker/food_library.json，
      此处为构建时内嵌的只读副本。条目只增不删，id 一经发布不改）──── */
export var FOOD_LIBRARY = [
  { id: "oats-dry", name: "Porridge Oats (Dry)", aka: "燕麦片（干）", per_100g: { kcal: 375, protein: 11.0, fat: 8.0, carb: 60.0 },
    portions: [{ label: "1 小袋", grams: 27 }, { label: "1 碗（干）", grams: 40 }], default_portion: "1 小袋", confidence: "low" },
  { id: "whole-milk", name: "Whole Milk", aka: "全脂牛奶", per_100g: { kcal: 66, protein: 3.5, fat: 3.7, carb: 4.7 },
    portions: [{ label: "1 杯 250ml", grams: 250 }, { label: "1 小盒 200ml", grams: 200 }], default_portion: "1 杯 250ml", confidence: "high" },
  { id: "egg-boiled", name: "Boiled Egg", aka: "鸡蛋（水煮）", per_100g: { kcal: 155, protein: 12.6, fat: 10.6, carb: 1.1 },
    portions: [{ label: "1 个", grams: 50 }, { label: "2 个", grams: 100 }], default_portion: "1 个", confidence: "low" },
  { id: "wholemeal-bread", name: "Wholemeal Bread", aka: "全麦面包", per_100g: { kcal: 247, protein: 11.0, fat: 3.0, carb: 41.0 },
    portions: [{ label: "1 片", grams: 36 }, { label: "2 片", grams: 72 }], default_portion: "1 片", confidence: "low" },
  { id: "white-bread", name: "White Bread", aka: "白面包", per_100g: { kcal: 265, protein: 9.0, fat: 3.2, carb: 49.0 },
    portions: [{ label: "1 片", grams: 38 }, { label: "2 片", grams: 76 }], default_portion: "1 片", confidence: "low" },
  { id: "yogurt-whole", name: "Whole Milk Natural Yogurt", aka: "全脂原味酸奶", per_100g: { kcal: 61, protein: 3.5, fat: 3.3, carb: 4.7 },
    portions: [{ label: "1 小杯 125g", grams: 125 }, { label: "1 大杯 170g", grams: 170 }], default_portion: "1 小杯 125g", confidence: "low" },
  { id: "granola", name: "M&S Raisin & Almond Granola", aka: "M&S 蜂蜜燕麦脆 granola（1kg 袋）", per_100g: { kcal: 406, protein: 11.2, fat: 8.7, carb: 67.5 },
    portions: [{ label: "1 份（标签）45g", grams: 45 }, { label: "小把约 25g", grams: 25 }], default_portion: "1 份（标签）45g", confidence: "high" },
  { id: "banana", name: "Banana", aka: "香蕉（去皮）", per_100g: { kcal: 89, protein: 1.1, fat: 0.3, carb: 22.8 },
    portions: [{ label: "1 根（中）", grams: 118 }, { label: "1 根（大）", grams: 136 }], default_portion: "1 根（中）", confidence: "low" },
  { id: "apple", name: "Apple", aka: "苹果（去核）", per_100g: { kcal: 52, protein: 0.3, fat: 0.2, carb: 13.8 },
    portions: [{ label: "1 个（中）", grams: 180 }], default_portion: "1 个（中）", confidence: "low" },
  { id: "rice-cooked", name: "White Rice (Cooked)", aka: "米饭（熟）", per_100g: { kcal: 116, protein: 2.6, fat: 0.3, carb: 25.9 },
    portions: [{ label: "1 碗 150g", grams: 150 }, { label: "半碗", grams: 75 }, { label: "大碗 200g", grams: 200 }], default_portion: "1 碗 150g", confidence: "low" },
  { id: "pasta-cooked", name: "Pasta (Cooked)", aka: "意面（熟）", per_100g: { kcal: 158, protein: 5.8, fat: 0.9, carb: 31.0 },
    portions: [{ label: "1 份 180g", grams: 180 }, { label: "大份 250g", grams: 250 }], default_portion: "1 份 180g", confidence: "low" },
  { id: "potato-boiled", name: "Boiled Potatoes", aka: "土豆（煮）", per_100g: { kcal: 87, protein: 1.9, fat: 0.1, carb: 20.0 },
    portions: [{ label: "1 个（中）", grams: 170 }], default_portion: "1 个（中）", confidence: "low" },
  { id: "chicken-breast", name: "Chicken Breast (Cooked)", aka: "鸡胸肉（熟）", per_100g: { kcal: 165, protein: 31.0, fat: 3.6, carb: 0 },
    portions: [{ label: "1 块 150g", grams: 150 }, { label: "小块 100g", grams: 100 }, { label: "大份 220g", grams: 220 }], default_portion: "1 块 150g", confidence: "low" },
  { id: "beef-lean-cooked", name: "Lean Beef (Cooked)", aka: "瘦牛肉（熟）", per_100g: { kcal: 250, protein: 26.0, fat: 15.0, carb: 0 },
    portions: [{ label: "1 份 150g", grams: 150 }], default_portion: "1 份 150g", confidence: "low" },
  { id: "salmon-cooked", name: "Salmon (Cooked)", aka: "三文鱼（熟）", per_100g: { kcal: 208, protein: 20.0, fat: 13.0, carb: 0 },
    portions: [{ label: "1 块 125g", grams: 125 }], default_portion: "1 块 125g", confidence: "low" },
  { id: "broccoli-cooked", name: "Broccoli (Cooked)", aka: "西兰花（熟）", per_100g: { kcal: 35, protein: 2.4, fat: 0.4, carb: 7.2 },
    portions: [{ label: "1 份 150g", grams: 150 }, { label: "大份 200g", grams: 200 }], default_portion: "1 份 150g", confidence: "low" },
  { id: "olive-oil", name: "Olive Oil", aka: "橄榄油（炒菜用油）", per_100g: { kcal: 884, protein: 0, fat: 100.0, carb: 0 },
    portions: [{ label: "一餐用油 10g", grams: 10 }, { label: "1 勺 14g", grams: 14 }], default_portion: "一餐用油 10g", confidence: "low" },
  { id: "peanut-butter", name: "Peanut Butter", aka: "花生酱", per_100g: { kcal: 588, protein: 25.0, fat: 50.0, carb: 20.0 },
    portions: [{ label: "1 勺 15g", grams: 15 }, { label: "2 勺 30g", grams: 30 }], default_portion: "1 勺 15g", confidence: "low" },
  { id: "latte-whole", name: "Whole Milk Latte", aka: "拿铁（全脂，中杯）", per_100g: { kcal: 56, protein: 2.9, fat: 3.0, carb: 4.5 },
    portions: [{ label: "中杯 350ml", grams: 350 }], default_portion: "中杯 350ml", confidence: "low" },
  { id: "cola", name: "Cola", aka: "可乐", per_100g: { kcal: 42, protein: 0, fat: 0, carb: 10.6 },
    portions: [{ label: "1 罐 330ml", grams: 330 }], default_portion: "1 罐 330ml", confidence: "low" },
  { id: "crisps", name: "Crisps", aka: "薯片（小包）", per_100g: { kcal: 530, protein: 6.0, fat: 31.0, carb: 53.0 },
    portions: [{ label: "1 小包 25g", grams: 25 }], default_portion: "1 小包 25g", confidence: "low" },
  { id: "ms-prawn-salad", name: "M&S Prawn Layered Salad", aka: "M&S 鲜虾沙拉（玛丽玫瑰酱）", per_100g: { kcal: 93, protein: 4.5, fat: 3.5, carb: 10.9 },
    portions: [{ label: "半盒", grams: 200 }, { label: "整盒", grams: 400 }], default_portion: "半盒", confidence: "high" },
  { id: "ms-chicken-chipotle-sub", name: "M&S Chicken & Chipotle Mayo Sub", aka: "M&S 鸡肉辣椒蛋黄酱三明治", per_100g: { kcal: 224, protein: 9.1, fat: 8.0, carb: 28.1 },
    portions: [{ label: "整包", grams: 192 }, { label: "半包", grams: 96 }], default_portion: "整包", confidence: "high" },
  { id: "tesco-strawberry-granola-yogurt-pot", name: "Tesco Strawberry & Granola Greek Style Yogurt", aka: "Tesco 草莓燕麦希腊酸奶杯", per_100g: { kcal: 146, protein: 3.7, fat: 8.9, carb: 12.4 },
    portions: [{ label: "半杯", grams: 90 }, { label: "整杯", grams: 180 }], default_portion: "整杯", confidence: "high" },
  { id: "tesco-chicken-salad-lemon-pepper-mayo", name: "Tesco Chicken Salad Sandwich with Lemon Pepper Mayo", aka: "Tesco 鸡肉沙拉三明治（柠檬胡椒蛋黄酱）", per_100g: { kcal: 201, protein: 12.2, fat: 6.1, carb: 23.2 },
    portions: [{ label: "整份", grams: 202 }], default_portion: "整份", confidence: "high" },
  { id: "ms-dukkah-chicken-bowl", name: "M&S Dukkah Chicken & Five Bean Houmous", aka: "M&S Dukkah 香料烤鸡藜麦碗", per_100g: { kcal: 122, protein: 7.6, fat: 6.2, carb: 7.6 },
    portions: [{ label: "整盒", grams: 305 }], default_portion: "整盒", confidence: "high" },
  { id: "ms-pasta-bowl-chicken-caesar", name: "M&S Chicken Caesar Pasta Bowl", aka: "M&S 鸡肉凯撒意面碗", per_100g: { kcal: 169, protein: 7.0, fat: 8.0, carb: 17.0 },
    portions: [{ label: "整份", grams: 280 }], default_portion: "整份", confidence: "high" },
  { id: "tesco-beef-quarter-pounder", name: "Tesco Beef Quarter Pounders", aka: "Tesco 英国牛肉厚汉堡饼（4 只装）", per_100g: { kcal: 302, protein: 18.9, fat: 22.8, carb: 4.8 },
    portions: [{ label: "1 个（生重）", grams: 97 }, { label: "整包 4 个（生重）", grams: 388 }], default_portion: "1 个（生重）", confidence: "high" },
  { id: "tesco-finest-smoked-haddock-fishcake", name: "Tesco Finest Smoked Haddock Fishcakes", aka: "Tesco Finest 烟熏黑线鳕鱼饼（芝士夹心）", per_100g: { kcal: 201, protein: 10.2, fat: 9.9, carb: 17.8 },
    portions: [{ label: "1 个", grams: 136 }, { label: "整包 2 个", grams: 271 }], default_portion: "1 个", confidence: "high" },
  { id: "tesco-red-seedless-grapes", name: "Tesco Red Seedless Grapes", aka: "Tesco 红提（无籽红葡萄，盒装）", per_100g: { kcal: 67, protein: 0.6, fat: 0.2, carb: 16.0 },
    portions: [{ label: "整盒 500g", grams: 500 }, { label: "半盒", grams: 250 }, { label: "一小把约 100g", grams: 100 }], default_portion: "半盒", confidence: "low" },
  /* 以下 4 条由 2026-09-06 周报从「我的食物」转正：首周各用过 2 次以上，
     每 100 克数值都是标签实读且通过算术交叉验证。原个人食物条目见 UF_SAME_AS。 */
  { id: "on-whey-strawberry", name: "Optimum Nutrition Strawberry Whey Protein", aka: "Optimum Nutrition 草莓乳清蛋白粉", per_100g: { kcal: 378, protein: 79.0, fat: 4.2, carb: 5.5 },
    portions: [{ label: "1 勺 30g", grams: 30 }, { label: "2 勺 60g", grams: 60 }], default_portion: "1 勺 30g", confidence: "high" },
  { id: "grahams-cottage-cheese", name: "Graham's Natural Cottage Cheese", aka: "Graham's 乡村奶酪（天然）", per_100g: { kcal: 104, protein: 12.0, fat: 4.5, carb: 3.6 },
    portions: [{ label: "一小勺约 10g", grams: 10 }, { label: "整盒 300g", grams: 300 }], default_portion: "一小勺约 10g", confidence: "high" },
  { id: "grahams-jersey-whole-milk", name: "Graham's Jersey Whole Milk", aka: "Graham's Jersey 全脂牛奶（比普通全脂高）", per_100g: { kcal: 74, protein: 3.6, fat: 4.8, carb: 4.4 },
    portions: [{ label: "100 g", grams: 100 }, { label: "1 杯 250ml", grams: 250 }, { label: "整瓶 1L", grams: 1000 }], default_portion: "100 g", confidence: "high" },
  { id: "tesco-plums-suntrail", name: "Suntrail Farms Plums", aka: "Tesco 李子（Suntrail Farms 熟成，1kg 袋）", per_100g: { kcal: 42, protein: 0.6, fat: 0.1, carb: 8.8 },
    portions: [{ label: "1 个约 75g", grams: 75 }, { label: "2 个约 150g", grams: 150 }, { label: "整包 1kg", grams: 1000 }], default_portion: "1 个约 75g", confidence: "high" },
  /* 以下 5 条由 2026-09-20 周报从「我的食物」转正：三周内各用过 5 次以上，
     每 100 克为标签实读且通过算术交叉验证。份量按他实际记过的克数重设，
     原来那种「整瓶 340g」的默认份量不好用。原个人条目见 UF_SAME_AS。 */
  { id: "tesco-multiseed-bread", name: "Tesco Multiseed Bread", aka: "Tesco 多种籽面包", per_100g: { kcal: 261, protein: 9.7, fat: 4.5, carb: 43.3 },
    portions: [{ label: "一片 50g", grams: 50 }, { label: "两片 100g", grams: 100 }, { label: "整包 800g", grams: 800 }], default_portion: "一片 50g", confidence: "high" },
  { id: "rosedene-gala-apple", name: "Rosedene Farms Gala Apples", aka: "Rosedene Farms 佳乐苹果", per_100g: { kcal: 56, protein: 0.6, fat: 0.5, carb: 11.6 },
    portions: [{ label: "100 g", grams: 100 }, { label: "1 个约 130g", grams: 130 }], default_portion: "100 g", confidence: "high" },
  { id: "ms-super-seed-peanut-butter", name: "M&S Super Seeded Peanut Butter", aka: "M&S 超级种子花生酱", per_100g: { kcal: 611, protein: 26.3, fat: 51.3, carb: 5.5 },
    portions: [{ label: "1 勺 20g", grams: 20 }, { label: "薄薄一层 15g", grams: 15 }, { label: "整瓶 340g", grams: 340 }], default_portion: "1 勺 20g", confidence: "high" },
  { id: "creamfields-quark", name: "Creamfields Low Fat Cottage Cheese", aka: "Creamfields 低脂干酪（高蛋白）", per_100g: { kcal: 56, protein: 8.9, fat: 0.9, carb: 3.1 },
    portions: [{ label: "25 g", grams: 25 }, { label: "半份 50g", grams: 50 }, { label: "整包 300g", grams: 300 }], default_portion: "25 g", confidence: "high" },
  { id: "tesco-wensleydale-apricot", name: "Tesco Wensleydale with Apricots", aka: "Tesco Wensleydale 奶酪（带杏干）", per_100g: { kcal: 357, protein: 16.8, fat: 24.7, carb: 14.9 },
    portions: [{ label: "15 g", grams: 15 }, { label: "25 g", grams: 25 }, { label: "整包 200g", grams: 200 }], default_portion: "15 g", confidence: "high" },
  /* 以下 9 条由 2026-09-27 周报加入：前 7 条是 AI 估过、但官网查得到标签的超市/连锁店食品，
     按官网数值收录；后 2 条是自己做的、文字估算记过两次以上的，按常见值收录（confidence: low）。
     对应的旧流水已由 LOG_FIX 改对并挂到这些条目上。 */
  { id: "tesco-all-butter-croissant", name: "Tesco All Butter Croissant", aka: "Tesco 黄油可颂（All Butter Croissant）", per_100g: { kcal: 421, protein: 7.9, fat: 25.2, carb: 39.0 },
    portions: [{ label: "1 个 67g", grams: 67 }, { label: "2 个 134g", grams: 134 }], default_portion: "1 个 67g", confidence: "high",
    note: "Tesco 官网标签：每 100 克 421 千卡、脂肪 25.2、碳水 39.0；每个 67 克 282 千卡、蛋白 5.3。" },
  { id: "tesco-maple-pecan-plait", name: "Tesco Maple & Pecan Plait", aka: "Tesco 枫糖胡桃卷（Maple & Pecan Plait）", per_100g: { kcal: 453, protein: 5.4, fat: 29.4, carb: 40.6 },
    portions: [{ label: "1 个 81g", grams: 81 }, { label: "2 个 162g", grams: 162 }], default_portion: "1 个 81g", confidence: "high",
    note: "Tesco 官网标签：每 100 克 453 千卡，每个 81 克 367 千卡。" },
  { id: "tesco-chocolate-twist", name: "Tesco All Butter Chocolate Twist", aka: "Tesco 黄油巧克力扭扭酥（Chocolate Twist）", per_100g: { kcal: 382, protein: 6.6, fat: 18.8, carb: 45.2 },
    portions: [{ label: "1 个约 76g", grams: 76 }], default_portion: "1 个约 76g", confidence: "high",
    note: "Tesco 官网 All Butter Chocolate Twist：每 100 克 382 千卡、脂肪 18.8、碳水 45.2，每个 290 千卡；蛋白按能量倒推。" },
  { id: "tesco-finest-olive-ciabatta", name: "Tesco Finest Olive Ciabatta", aka: "Tesco finest 橄榄恰巴塔", per_100g: { kcal: 243, protein: 8.1, fat: 5.7, carb: 37.8 },
    portions: [{ label: "一块 85g", grams: 85 }, { label: "整条 270g", grams: 270 }], default_portion: "一块 85g", confidence: "high",
    note: "Tesco 官网与 Open Food Facts：每 100 克 243 千卡、蛋白 8.1、脂肪 5.7、碳水 37.8、纤维 4.2。" },
  { id: "ms-udon-noodles", name: "M&S Udon Noodles", aka: "M&S 乌冬面（即食，275g 装）", per_100g: { kcal: 155, protein: 4.4, fat: 1.4, carb: 30.4 },
    portions: [{ label: "半包 138g", grams: 138 }, { label: "整包 275g", grams: 275 }], default_portion: "整包 275g", confidence: "high",
    note: "M&S 标签（Ocado、Open Food Facts）：每 100 克 155 千卡、蛋白 4.4、脂肪 1.4、碳水 30.4。" },
  { id: "waitrose-beef-short-ribs", name: "Waitrose Beef Short Ribs (Raw)", aka: "Waitrose 英国牛肋排（带骨生重）", per_100g: { kcal: 253, protein: 19.0, fat: 19.8, carb: 0 },
    portions: [{ label: "1/4 盒 135g", grams: 135 }, { label: "3/4 盒 405g", grams: 405 }, { label: "整盒约 540g", grams: 540 }], default_portion: "1/4 盒 135g", confidence: "high",
    note: "Waitrose 官网：每盒一般约 540 克，每 100 克 253 千卡、蛋白 19、脂肪 19.8。按买来的带骨生重记；炖汤连汤喝，脂肪算全部吃进去。" },
  { id: "popeyes-chicken-cruncher", name: "Popeyes Chicken Cruncher", aka: "Popeyes Chicken Cruncher 小鸡肉汉堡", per_100g: { kcal: 244, protein: 14.5, fat: 9.4, carb: 24.8 },
    portions: [{ label: "1 个", grams: 110 }, { label: "2 个", grams: 220 }], default_portion: "1 个", confidence: "high",
    note: "Popeyes 英国官网：每个 268 千卡、蛋白 16、脂肪 10.3、碳水 27.3。官网不给克数，按每个约 110 克折算，按「个」记就准。" },
  { id: "home-roast-chicken-thigh", name: "Roast Chicken Thigh (Boneless)", aka: "烤鸡腿肉（去骨，少油腌制）", per_100g: { kcal: 209, protein: 26.0, fat: 10.9, carb: 0 },
    portions: [{ label: "一份 185g", grams: 185 }, { label: "一大份 320g", grams: 320 }], default_portion: "一份 185g", confidence: "low",
    note: "自己做的，由文字估算整理进来（9/20、9/21 各记过一次），数值是常见值估算。" },
  { id: "home-boiled-sweetcorn", name: "Boiled Corn on the Cob", aka: "煮玉米", per_100g: { kcal: 96, protein: 3.4, fat: 1.5, carb: 21.0 },
    portions: [{ label: "一根约 230g", grams: 230 }], default_portion: "一根约 230g", confidence: "low",
    note: "由文字估算整理进来（9/21、9/23 各记过一次），按煮熟甜玉米的常见值。" },
  /* 2026-09-27 第二批：同样是 AI 估过、Tesco 官网查得到的烘焙点心 */
  { id: "tesco-cheese-twist", name: "Tesco Cheese Twist", aka: "Tesco 芝士扭扭酥（Cheese Twist）", per_100g: { kcal: 415, protein: 12.5, fat: 23.6, carb: 36.8 },
    portions: [{ label: "1 个 80g", grams: 80 }], default_portion: "1 个 80g", confidence: "high",
    note: "Tesco 官网：每 100 克 415 千卡、脂肪 23.6、碳水 36.8，每个 332 千卡；蛋白按每个约 10 克折算。" },
  { id: "tesco-pain-au-chocolat", name: "Tesco All Butter Pain au Chocolat", aka: "Tesco 黄油巧克力可颂（Pain au Chocolat）", per_100g: { kcal: 430, protein: 7.8, fat: 24.6, carb: 42.9 },
    portions: [{ label: "1 个 76g", grams: 76 }, { label: "2 个 152g", grams: 152 }], default_portion: "1 个 76g", confidence: "high",
    note: "Tesco 官网 All Butter Pain au Chocolat：每 100 克 430 千卡、脂肪 24.6，每个 327 千卡；蛋白 7.8、碳水 42.9 是 9/29 你拍的包装标签读数（10/4 周报更新）。" },
  /* 2026-10-04 周报从「我的食物」转正：一周用了 5 次，每 100 克与整包都是标签实读、双模型复核一致 */
  { id: "boots-steak-onion-sandwich", name: "Boots Steak & Balsamic Onion Sandwich", aka: "Boots 牛排香醋洋葱三明治", per_100g: { kcal: 207, protein: 12.0, fat: 5.2, carb: 27.0 },
    portions: [{ label: "整包 195g", grams: 195 }, { label: "半个 98g", grams: 98 }], default_portion: "整包 195g", confidence: "high",
    note: "Boots 包装标签：每 100 克 207 千卡、蛋白 12、脂肪 5.2、碳水 27；整包 404 千卡。" },
  { id: "tesco-melon-kiwi-strawberry", name: "Tesco Melon, Kiwi & Strawberry", aka: "Tesco 甜瓜猕猴桃草莓水果杯（250g）", per_100g: { kcal: 38, protein: 0.6, fat: 0.4, carb: 7.2 },
    portions: [{ label: "整盒 250g", grams: 250 }, { label: "半盒 125g", grams: 125 }], default_portion: "整盒 250g", confidence: "high",
    note: "Tesco 官网营养表：每 100 克 38 千卡；标签份量半盒 125g = 47 千卡，整盒约 95 千卡。" },
  /* 2026-10-11 周报从「我的食物」转正：一周用了 12 次，扫码数据经算术核对（含纤维）完全对得上 */
  { id: "tesco-finest-wholemeal-seeds-grains", name: "Tesco Finest Wholemeal, Seeds & Grains Loaf", aka: "Tesco Finest 全麦籽粒面包", per_100g: { kcal: 260, protein: 11.4, fat: 5.8, carb: 37.0 },
    portions: [{ label: "一片 40g", grams: 40 }, { label: "两片 80g", grams: 80 }], default_portion: "一片 40g", confidence: "high",
    barcodes: ["5057753893958"],
    note: "Open Food Facts（条形码 5057753893958）：每 100 克 260 千卡、蛋白 11.4、脂肪 5.8、碳水 37、纤维 7。" },
  /* 2026-10-18 周报从「我的食物」转正：两周各用了 12 次和 7 次，扫码数据经算术核对（含纤维）对得上 */
  { id: "usn-bluelab-whey-choc-caramel", name: "USN BlueLab Chocolate Caramel Whey Protein", aka: "USN BlueLab 巧克力焦糖乳清蛋白粉", per_100g: { kcal: 382, protein: 71.0, fat: 5.8, carb: 7.2 },
    portions: [{ label: "1 勺 30g", grams: 30 }, { label: "2 勺 60g", grams: 60 }], default_portion: "1 勺 30g", confidence: "high",
    barcodes: ["6009544910770"],
    note: "包装标签：每 100 克 382 千卡、蛋白 71、脂肪 5.8、碳水 7.2、纤维 7.1。Open Food Facts 那条写 441 千卡，和它自己的四个数对不上，没采用。" },
  { id: "jasons-sourdough", name: "Jason's Sourdough", aka: "Jason's 酸面包", per_100g: { kcal: 255, protein: 9.3, fat: 2.7, carb: 46.5 },
    portions: [{ label: "一片 65g", grams: 65 }, { label: "半片 32g", grams: 32 }], default_portion: "一片 65g", confidence: "high",
    barcodes: ["5025125000105"],
    note: "Open Food Facts（条形码 5025125000105）：每 100 克 255 千卡、蛋白 9.3、脂肪 2.7、碳水 46.5、纤维 3.6；一片 64.5 克。" },
  /* 2026-10-25 周报从「我的食物」转正：两周各用了 14 次和 7 次，扫码数据经算术核对（含纤维）对得上 */
  { id: "jaffa-easy-peelers", name: "Jaffa Easy Peelers", aka: "Jaffa 易剥小柑橘", per_100g: { kcal: 45, protein: 0.7, fat: 0.2, carb: 9.6 },
    portions: [{ label: "一个约 100g", grams: 100 }, { label: "两个约 200g", grams: 200 }, { label: "整包 600g", grams: 600 }], default_portion: "一个约 100g", confidence: "high",
    barcodes: ["10008546"],
    note: "扫码数据：每 100 克 45 千卡、蛋白 0.7、脂肪 0.2、碳水 9.6、纤维 1.2。" },
  { id: "coop-semi-skimmed-milk", name: "Co-op Semi-Skimmed Milk", aka: "Co-op 半脱脂牛奶", per_100g: { kcal: 50, protein: 3.6, fat: 1.8, carb: 4.8 },
    portions: [{ label: "一杯 250ml", grams: 250 }, { label: "100ml", grams: 100 }], default_portion: "100ml", confidence: "high",
    barcodes: ["5000128104494"],
    note: "扫码数据：每 100 毫升 50 千卡、蛋白 3.6、脂肪 1.8、碳水 4.8，和英国半脱脂奶的标准值一致。" },
  /* 2026-11-01 周报从「我的食物」转正：两周用了 8 次，扫码数据经算术核对对得上 */
  { id: "ms-british-whole-milk", name: "M&S Whole Milk", aka: "M&S 英国全脂牛奶", per_100g: { kcal: 65, protein: 3.5, fat: 3.7, carb: 4.7 },
    portions: [{ label: "一杯 250ml", grams: 250 }, { label: "150ml", grams: 150 }, { label: "100ml", grams: 100 }], default_portion: "100ml", confidence: "high",
    barcodes: ["00348737"],
    note: "扫码数据：每 100 毫升 65 千卡、蛋白 3.5、脂肪 3.7、碳水 4.7，和英国全脂奶的标准值一致。" },
  /* 2026-11-08 周报从「我的食物」转正：两周各用了 10 次和 8 次，数值经算术核对对得上 */
  { id: "ms-swiss-style-muesli", name: "M&S Swiss Style Muesli", aka: "M&S 瑞士风味什锦麦片", per_100g: { kcal: 367, protein: 10.7, fat: 5.0, carb: 66.3 },
    portions: [{ label: "一小把 10g", grams: 10 }, { label: "一份 45g", grams: 45 }], default_portion: "一小把 10g", confidence: "high",
    barcodes: ["29435197"],
    note: "扫码数据：每 100 克 367 千卡、蛋白 10.7、脂肪 5、碳水 66.3、纤维 7.1。你平时撒 8 到 16 克在酸奶上。" },
  { id: "tesco-free-range-eggs", name: "Tesco Free Range Eggs", aka: "Tesco 放养鸡蛋", per_100g: { kcal: 143, protein: 12.6, fat: 9.5, carb: 0.7 },
    portions: [{ label: "1 个 50g", grams: 50 }, { label: "2 个 100g", grams: 100 }, { label: "3 个 150g", grams: 150 }], default_portion: "2 个 100g", confidence: "high",
    note: "包装标签：每 100 克 143 千卡、蛋白 12.6、脂肪 9.5、碳水 0.7，和英国鸡蛋的常见标签一致。原个人条目默认「整包」，已改成按个数。" },
  /* 以下 3 条由 2026-11-23 周报从「我的食物」转正：11/9 起各用过 6 到 10 次，标签核过。原个人条目见 UF_SAME_AS。 */
  { id: "tesco-finest-white-boule", name: "Tesco Finest White Boule", aka: "Tesco Finest 石烤白面包 Boule（400g）", per_100g: { kcal: 230, protein: 8.4, fat: 0.7, carb: 45.6 },
    portions: [{ label: "薄片 40g", grams: 40 }, { label: "标签一片 80g", grams: 80 }, { label: "整个 400g", grams: 400 }], default_portion: "薄片 40g", confidence: "high",
    barcodes: ["0289268002357"],
    note: "Tesco 官网标签：每 100 克 230 千卡、蛋白 8.4、脂肪 0.7、碳水 45.6、纤维 3.9；标签一片 80 克 184 千卡。你平时切 30 到 45 克一片。" },
  { id: "milbona-light-cheese", name: "Milbona Light Cheese", aka: "Milbona Light 低脂奶酪（Lidl）", per_100g: { kcal: 140, protein: 12.0, fat: 7.5, carb: 6.0 },
    portions: [{ label: "1 份 17g", grams: 17 }, { label: "2 份 34g", grams: 34 }], default_portion: "1 份 17g", confidence: "high",
    barcodes: ["20206079"],
    note: "扫码数据：每 100 克 140 千卡、蛋白 12、脂肪 7.5、碳水 6、纤维 0.5，算术对得上。" },
  { id: "tesco-all-butter-scones", name: "Tesco All Butter Scones", aka: "Tesco 黄油司康（All Butter Scones）", per_100g: { kcal: 372, protein: 8.2, fat: 16.2, carb: 47.1 },
    portions: [{ label: "1 个 70g", grams: 70 }, { label: "2 个 140g", grams: 140 }], default_portion: "1 个 70g", confidence: "high",
    barcodes: ["5052003583214"],
    note: "Tesco 官网标签：每 100 克 372 千卡、脂肪 16.2；每个 70 克 261 千卡。" },
  /* 2026-12-01 他报的自家菜，按食材逐项估算 */
  { id: "home-tomato-beef-tofu-stew", name: "Homemade Tomato, Beef Mince & Tofu Stew", aka: "番茄牛肉末洋葱豆腐煲（自家做，整锅）", per_100g: { kcal: 92, protein: 10.0, fat: 4.4, carb: 3.3 },
    portions: [{ label: "整锅 1535g", grams: 1535 }, { label: "半锅", grams: 768 }, { label: "三分之一锅", grams: 512 }, { label: "四分之一锅", grams: 384 }], default_portion: "半锅", confidence: "low",
    note: "2026-12-01 按食材估算：Tesco 5% 牛肉末 500 克、北豆腐 250 克、白洋葱 2 个约 300 克、小青椒 2 个约 200 克、碎番茄罐头半罐 200 克、炒菜油两次共约 20 克，加生抽、老抽、蚝油、豆瓣酱、蒜蓉豆豉酱各一勺。整锅约 1410 千卡、蛋白 152、脂肪 67、碳水 51。按份数选；克数是按生料总重分的，用秤称熟菜会不准。油每多一勺多 88 千卡；如果用的是嫩豆腐，整锅少约 170 千卡。" }
];

/* ── 个人食物的就地修正（2026-09-12 起没有「已停用」一栏了）──────
   手机 localStorage 里的原条目一律不动，这里只改页面显示出来的样子。
   已经记进流水的条目也不受影响：流水里的营养值是当时写死的，不回查食物库。

   UF_SAME_AS：和某个正式条目其实是同一样东西（同一罐蛋白粉扫了两遍之类）。
     食物库和搜索里只留正式那一条，历史常用度并到它身上；旧流水仍查得到来源。
   UF_FIX：名字或数值有错的，在这里改对，条目照常留在食物库里能用。
     why 会显示在「选份量」面板底部，方便对着标签复核。 */
export var UF_SAME_AS = {
  "uf-mtizzqpo": "on-whey-strawberry",          /* 草莓乳清蛋白粉：标签实读那次 */
  "uf-mtizxzcd": "on-whey-strawberry",          /* 同一罐的第一次识别，数值是估的 */
  "uf-mtkfdrx5": "grahams-cottage-cheese",
  "uf-mtojka7b": "grahams-jersey-whole-milk",
  "uf-mtojgob8": "tesco-plums-suntrail",
  "uf-mtldygj5": "tesco-beef-quarter-pounder",
  /* 2026-09-20 周报新增 */
  "uf-mtwo4ipo": "tesco-multiseed-bread",
  "uf-mtojkoti": "rosedene-gala-apple",
  "uf-mtwo43hx": "ms-super-seed-peanut-butter",
  "uf-mtyn6bi0": "creamfields-quark",
  "uf-mtojhgy9": "tesco-wensleydale-apricot",
  "uf-mtwo3mo8": "whole-milk",              /* 扫出来和库里「全脂牛奶」四个数一模一样 */
  "uf-mtszgo1x": "uf-mu79dwwl",             /* 汤达人扫了三遍，留 9/18 那条（多一个「面饼」份量） */
  "uf-mu03zusd": "uf-mu79dwwl",
  "uf-mtojjb9f": "uf-mu044y37",             /* 提卡鸡肉扫了两遍，留重扫那条（数值更准） */
  /* 2026-09-27 周报新增 */
  "uf-mui6ei83": "uf-mucs1s7j",             /* 「宝宝李子番茄」和「小李子番茄」是同一样东西 */
  "uf-mui6q82u": "whole-milk",              /* Co-op 全脂牛奶：四个数和库里「全脂牛奶」一样 */
  /* 2026-10-04 周报新增 */
  "uf-mumeelle": "tesco-pain-au-chocolat",  /* 9/29 拍成分表时照片没传上去，存成了全 0 的空条目；复核模型读到的就是这款 */
  "uf-mumef1am": "tesco-pain-au-chocolat",  /* 同上，第二次 */
  "uf-mumehqr31u8": "tesco-pain-au-chocolat", /* 文字估算建的同一款，数值和库里一样 */
  "uf-mumxjm4x": "uf-mumxk7bc",             /* 巴沙鱼柳扫了两遍，留按生重算、用过的那条 */
  "uf-mutyvlbt": "rosedene-gala-apple",     /* 扫码的 Tesco Gala 苹果，四个数和库里那条一样 */
  "uf-mutyynq5wx8": "tesco-plums-suntrail", /* 文字估算的「李子」，库里已有 Tesco 李子 */
  "uf-mupagmsc": "boots-steak-onion-sandwich",
  /* 2026-10-11 周报新增 */
  "uf-muuz1qdo": "tesco-finest-wholemeal-seeds-grains",
  "uf-muuetrdx": "uf-mv423q8v",             /* 同一款 Finest 厚切西冷，拍照和扫码各入了一次，留扫码那条 */
  "uf-mv1d3g9x4jb": "uf-muzw4iyka7i",       /* 「食用油（炒菜用）」和「食用油」是同一样，文字估算建了两次 */
  /* 2026-10-18 周报新增 */
  "uf-mv107h5h": "usn-bluelab-whey-choc-caramel",
  "uf-mv51pjra": "jasons-sourdough",
  "uf-mv5hz2fv": "uf-mv5i4872grt",          /* 红腰豆罐头一次建了三条，四个数完全一样，留记过流水的那条 */
  "uf-mv5i02r7": "uf-mv5i4872grt",
  /* 2026-10-25 周报新增 */
  "uf-muvpk02q": "jaffa-easy-peelers",
  "uf-mveuvlxg": "coop-semi-skimmed-milk",
  /* 2026-11-01 周报新增 */
  "uf-mvkoohc5": "ms-british-whole-milk",
  "uf-mvw8fnrp": "uf-mvw8giqc",             /* 芒果菠萝隔夜燕麦拍了两次，留记过流水的那条 */
  "uf-mvvh084i": "uf-mvwjzk58",             /* 迷你芝士扭结酥建了两次，数值一样，留用得多的那条 */
  /* 2026-11-08 周报新增 */
  "uf-mvmdvne9": "ms-swiss-style-muesli",
  "uf-mu865caf": "tesco-free-range-eggs",
  /* 2026-11-23 周报新增 */
  "uf-mweqq9ro": "tesco-finest-white-boule",
  "uf-mvs2vgvc": "milbona-light-cheese",
  "uf-mwaup75j": "tesco-all-butter-scones",
  "uf-mwaiw97q": "tesco-strawberry-granola-yogurt-pot",  /* 拍照又入了一次，热量一样，碳蛋脂是估的，以库里那条为准 */
  "uf-mvvgzile": "tesco-melon-kiwi-strawberry",           /* 四个数和库里那条一样 */
  "uf-mwqr5v7a": "uf-mumxk7bc",                           /* 巴沙鱼柳第三次扫码，数值一样，留原来那条 */
  /* 2026-12-23 统一英文名时发现的重复：同一款拍照和扫码各存了一次，数值一样或只差一版标签，留份量全、较新的那条 */
  "uf-muvol6kb": "tesco-strawberry-granola-yogurt-pot",
  "uf-mtlxnzmq": "uf-mwm33dpy",
  "uf-mullx6bc": "uf-mtojhvad",
  "uf-mtojigxq": "uf-mu79a2v8",
  "uf-mtojjrk3": "uf-mv0zrhkt",
  "uf-mulm14px": "uf-mv5ht7j9",
  "uf-muthxhak": "uf-mvdjpj3v",
  "uf-mwkoz7t4": "uf-mviiit59",
  "uf-mvqz7tyk": "uf-mw8fazal",
  "uf-mvy19hu5": "uf-mwkzfav5",
  "uf-mw0ynjrj": "uf-mwm2nxvm",
  "uf-mw0zj1am": "uf-mwnvpn4s",
  "uf-mw2im8o9": "uf-mwj9m42n"
};
export var UF_FIX = {
  /* 2026-12-23：170 种包装食品逐一和超市或品牌官网核对，错的在这里（没列的是一致，或官网查不到） */
  "uf-mtonjb9b": { per_100g: { kcal: 216, protein: 3.4, fat: 11, carb: 24.2 }, portions: [{ label: "整包（熟）", grams: 294 }, { label: "半包（熟）", grams: 147 }], default_portion: "半包（熟）",
    why: "2026-12-23 逐一和官网核对：存的是「每半包（147 克熟）」那一列，当成了每 100 克。Tesco 官网每 100 克 216 千卡，原来 316。成分表按烤熟算，整包 350 克烤熟是 294 克。" },
  "uf-mujkeunx": { per_100g: { kcal: 33, protein: 0.6, fat: 0.5, carb: 6.1 },
    why: "2026-12-23 逐一和官网核对：原来包装上没有成分表，是按草莓平均值估的；换成 Tesco 官网的数，碳水 7.7 → 6.1，热量几乎没变。" },
  "uf-mwoz6szs": { per_100g: { kcal: 48, protein: 1.6, fat: 1.2, carb: 6.5, fiber: 2.5 },
    why: "2026-12-23 逐一和官网核对：扫码数据库里热量录错了（39），Tesco 官网是 48 千卡，碳蛋脂没错。" },
  "uf-mucs1s7j": { per_100g: { kcal: 26, protein: 1.1, fat: 0.5, carb: 3.6 },
    why: "2026-12-23 逐一和官网核对：原来是按番茄平均值估的；Tesco 官网每 100 克 26 千卡，原来 18。" },
  "uf-murebcjr": { per_100g: { kcal: 35, protein: 1.1, fat: 0.2, carb: 5.6 },
    why: "2026-12-23 逐一和官网核对：原来是按黑莓平均值估的；Tesco 官网每 100 克 35 千卡，原来 43。" },
  "uf-mv7104rs": { per_100g: { kcal: 125, protein: 6.6, fat: 3.9, carb: 15, fiber: 1.8 },
    why: "2026-12-23 逐一和官网核对：碳水把纤维多算了一遍，Tesco 官网是 15.0，原来 16.8；热量没变。" },
  "uf-mu044y37": { per_100g: { kcal: 124, protein: 24.7, fat: 2.2, carb: 1.1 },
    why: "2026-12-23 逐一和官网核对：脂肪和碳水读成了「每 1/4 包」那一列，蛋白读错一位；Tesco 官网蛋白 24.7、脂肪 2.2、碳水 1.1，热量没变。" },
  "uf-mu8p5wzx": { per_100g: { kcal: 29, protein: 2.2, fat: 0.5, carb: 2.8 }, portions: [{ label: "一份(100g)", grams: 100 }, { label: "半包", grams: 450 }, { label: "整包", grams: 900 }], default_portion: "一份(100g)",
    why: "2026-12-23 逐一和官网核对：原来整条是估的；Tesco 官网每 100 克 29 千卡（原来 34），一包 900 克。" },
  "uf-mumsmxsy": { per_100g: { kcal: 45, protein: 0.9, fat: 0.2, carb: 9.1, fiber: 1.5 },
    why: "2026-12-23 逐一和官网核对：蛋白、碳水录成了「每份 80 克」那一列，热量也不对；Tesco 官网每 100 克 45 千卡，原来 57。" },
  "uf-mu8p7cd3": { per_100g: { kcal: 36, protein: 3.6, fat: 0.5, carb: 2.8 }, portions: [{ label: "一份 (100g)", grams: 100 }, { label: "半包", grams: 450 }, { label: "整包", grams: 900 }], default_portion: "一份 (100g)",
    why: "2026-12-23 逐一和官网核对：原来整条是估的；Tesco 官网每 100 克 36 千卡（原来 23），一包 900 克。" },
  "uf-mvalwmzs": { per_100g: { kcal: 208, protein: 12, fat: 7.2, carb: 22, fiber: 2.7 }, portions: [{ label: "整个约 215g", grams: 215 }, { label: "100 g", grams: 100 }], default_portion: "整个约 215g",
    why: "2026-12-23 逐一和官网核对：热量和碳蛋脂没错，只有纤维录成了整包的 5.8，每 100 克是 2.7；补上整个约 215 克（448 千卡）的份量。" },
  "uf-mw3malyf": { per_100g: { kcal: 71, protein: 10, fat: 0.2, carb: 6.4 },
    why: "2026-12-23 逐一和官网核对：扫码数据库里热量录错了（57），Tesco 官网是 71 千卡，碳蛋脂没错。" },
  "uf-mu4f5dze": { portions: [{ label: "半包（熟）", grams: 91 }, { label: "整包（熟）", grams: 182 }], default_portion: "半包（熟）",
    why: "2026-12-23 逐一和官网核对：每 100 克的数没错。成分表是按做熟后的重量算的，整包 230 克做熟去皮是 182 克，原来按 230 克算，整包多 100 千卡。" },
  "uf-mu8p8024": { portions: [{ label: "半包（熟）", grams: 168 }, { label: "整包（熟）", grams: 336 }, { label: "每100克", grams: 100 }], default_portion: "半包（熟）",
    why: "2026-12-23 逐一和官网核对：每 100 克的数没错（官网现在卖的是新配方，以你拍的那包为准）。成分表是按做熟后的重量算的，整包 390 克做熟是 336 克。" },
  "uf-mvo6l2l1": { portions: [{ label: "半包（熟）", grams: 128 }, { label: "整包（熟）", grams: 256 }, { label: "100 g", grams: 100 }], default_portion: "半包（熟）",
    why: "2026-12-23 逐一和官网核对：每 100 克的数没错。成分表是按做熟后的重量算的，半包炒熟是 128 克，原来份量写的 161 克是生重。" },
  "uf-mw8fazal": { portions: [{ label: "整包(熟)", grams: 366 }, { label: "半包(熟)", grams: 183 }], default_portion: "整包(熟)",
    why: "2026-12-23 逐一和官网核对：每 100 克的数没错。成分表是按做熟后的重量算的，整包热好是 366 克，去掉了「整包（生）400 克」这个会多算的选项。" },
  "uf-mwpbdjpf": { portions: [{ label: "整盒（熟）", grams: 356 }, { label: "半盒（熟）", grams: 178 }, { label: "100 g", grams: 100 }], default_portion: "整盒（熟）",
    why: "2026-12-23 逐一和官网核对：每 100 克的数没错。成分表是按做熟后的重量算的，400 克的一盒烤好是 356 克（419 千卡）。" },
  "uf-mvshprgs": { portions: [{ label: "整包（沥干）", grams: 125 }, { label: "半包（沥干）", grams: 63 }, { label: "一份(30g)", grams: 30 }], default_portion: "整包（沥干）",
    why: "2026-12-23 逐一和官网核对：每 100 克的数没错，但 200 克是连水的重量，沥干是 125 克。" },
  "uf-mwkzfav5": { portions: [{ label: "整包(微波加热后)", grams: 364 }, { label: "半包", grams: 182 }], default_portion: "整包(微波加热后)",
    why: "2026-12-23 逐一和官网核对：每 100 克的数没错。成分表是按做熟后的重量算的，整包热好是 364 克，去掉了「整包（未加热）400 克」这个会多算的选项。" },
  "uf-mwoyae17": { portions: [{ label: "1 个（熟）", grams: 213 }, { label: "整包 2 个（熟）", grams: 426 }, { label: "100 g", grams: 100 }], default_portion: "1 个（熟）",
    why: "2026-12-23 逐一和官网核对：每 100 克的数没错。成分表是按做熟后的重量算的，整包 450 克热好是 426 克。" },
  "uf-mumxk7bc": { portions: [{ label: "半包（煎后）", grams: 107 }, { label: "整包（煎后）", grams: 213 }], default_portion: "半包（煎后）",
    why: "2026-12-23 逐一和官网核对：每 100 克的数没错，是煎熟后的数：整包 250 克煎好是 213 克，去掉了「整包（生重）250 克」这个会多算的选项。",
    note: "成分表是煎熟后的每 100 克；称生的会多算。" },
  "uf-muybu21r": { portions: [{ label: "半包（熟）", grams: 109 }, { label: "整包（熟）", grams: 218 }, { label: "100 g", grams: 100 }], default_portion: "半包（熟）",
    why: "2026-12-23 逐一和官网核对：每 100 克的数没错，是烤好后的数：官网半包 109 克，整包 460 克烤好约 218 克。" },
  "uf-mvko5epf": { portions: [{ label: "半包（煎后）", grams: 61 }, { label: "整包（煎后）", grams: 122 }, { label: "100 g", grams: 100 }], default_portion: "半包（煎后）",
    why: "2026-12-23 逐一和官网核对：每 100 克的数没错，是煎熟后的数：整包 165 克煎好约 122 克，半包 61 克（74 千卡）。" },
  "uf-mwf9krae": { portions: [{ label: "整个", grams: 234 }, { label: "半个", grams: 117 }, { label: "100 g", grams: 100 }], default_portion: "整个",
    why: "2026-12-23 逐一和官网核对：每 100 克的数没错；原来没有整个的份量，M&S 官网一个 234 克（414 千卡）。" },
  "uf-mwt5cxvv": { portions: [{ label: "一份 1/4 盒", grams: 125 }, { label: "整盒", grams: 500 }, { label: "100 g", grams: 100 }], default_portion: "一份 1/4 盒",
    why: "2026-12-23 逐一和官网核对：每 100 克的数没错；标签上一份是 1/4 盒 125 克，原来写成 250。" },
  "uf-mv713v5i": { portions: [{ label: "2 根（熟）", grams: 108 }, { label: "1 根（熟）", grams: 54 }, { label: "整包 6 根（熟）", grams: 324 }], default_portion: "2 根（熟）",
    why: "2026-12-23 逐一和官网核对：每 100 克的数没错，是做熟后的数：标签上 2 根做熟 108 克（260 千卡），整包 6 根约 324 克。" },
  "uf-mvtddn3r": { portions: [{ label: "一份 1/4 盒", grams: 125 }, { label: "整盒", grams: 500 }, { label: "100 g", grams: 100 }], default_portion: "一份 1/4 盒",
    why: "2026-12-23 逐一和官网核对：每 100 克的数没错；标签上一份是 1/4 盒 125 克，原来写成 100。" },
  "uf-mvshr6ns": { portions: [{ label: "半个（熟）", grams: 166 }, { label: "整个（熟）", grams: 331 }], default_portion: "半个（熟）",
    why: "2026-12-23 逐一和官网核对：每 100 克的数没错，整个 337 克烤好是 331 克。" },
  "uf-mu79dwwl": { per_100g: { kcal: 407, protein: 7.1, fat: 19.5, carb: 50.6 },
    note: "标签实读：每 100 克 1702 千焦（约 407 千卡），蛋白质 7.1 g，脂肪 19.5 g，碳水化合物 50.6 g；整包 130 克，其中面饼约 90 克。",
    why: "碳水读错了一位：存的是 60.6，另外两次拍的都是 50.6，只有 50.6 和标签上的 1702 千焦对得上。热量没变。" },
  "uf-mu79a2v8": { portions: [{ label: "半包（熟）", grams: 92 }, { label: "整包（熟）", grams: 184 }], default_portion: "半包（熟）",
    why: "成分表是按做熟去皮后的重量算的，整包 230 克做熟是 184 克（Tesco 官网），原来按 230 克算，整包多 112 千卡；每 100 克的数没错。" },
  "uf-mtizeexx": { name: "Grissini 意式细面包棒",
    why: "入库时名字里留着提示词模板的「品牌+」，已改；每 100 克的四个数没动。" },
  "uf-mtojl53j": { name: "Tesco 鸡肉提卡烤串（Firepit）", portions: [{ label: "半包（熟）", grams: 124 }, { label: "整包（熟）", grams: 248 }], default_portion: "半包（熟）",
    why: "成分表是按烤熟后的重量算的，整包 300 克烤好是 248 克（Tesco 官网），原来按 300 克算，整包多 67 千卡；每 100 克的数没错。" },
  "uf-mtojhvad": { name: "Tesco 甜玉米棒（4 根装）",
    per_100g: { kcal: 107, protein: 3.7, fat: 2.5, carb: 16.1 },
    portions: [{ label: "1 根约 89g", grams: 89 }, { label: "整包 4 根 350g", grams: 350 }],
    default_portion: "1 根约 89g",
    why: "2026-09-20 查了 Tesco 官网与 Nutracheck、FatSecret、Open Food Facts 四个来源，" +
         "一致是每 100 克 107 千卡、蛋白 3.7、脂肪 2.5、碳水 16.1、纤维 2.9。" +
         "原来存的蛋白 2.5、脂肪 0.6 是把标签整列看串了一行——2.5 是脂肪那行、0.6 是饱和脂肪那行。" +
         "热量和碳水本来就是对的。包装也改了：原来写整包 270 克，实际是 4 根共 350 克、每根约 89 克。" },
  "uf-mtojjb9f": { name: "Eastman's 提卡鸡肉切片",
    portions: [{ label: "整包 240 g", grams: 240 }, { label: "1 份约 60 g", grams: 60 }],
    default_portion: "整包 240 g",
    note: "AI 识别：能量和营养成分均为标签实读值。",   /* 原注记末尾那条整包警告已在下面解释清楚，不再重复显示 */
    why: "每 100 克四个数自己对得上（碳蛋脂算 123，标签写 124），数值可用。当初报警的是整包那栏：" +
         "标签上的 74 kcal 是每份约 60 克、不是整包，已把这个份量补成选项。" },
  /* 2026-09-20 周报：这两条的标签上蛋白质和碳水那两行没识别出来，被当成 0 存进去了。
     热量是标签实读的、可信，所以热量不动；蛋白和碳水按同类产品的典型比例补上，
     属于估算值，why 里说清楚了。 */
  "uf-mu03wur3": { name: "Tesco finest 鳕鱼欧芹鱼饼（2 个装 290g）",
    per_100g: { kcal: 182, protein: 10.8, fat: 7.1, carb: 18.4 },
    portions: [{ label: "1 个约 137g", grams: 137 }, { label: "整包 2 个（熟）", grams: 274 }],
    default_portion: "1 个约 137g",
    why: "2026-09-20 对着 Tesco 官网这款（Finest 2 Cod & Parsley Fishcakes 290g）核过：" +
         "每 100 克 182 千卡、碳水 18.4、纤维 1.1，和你扫到的热量 182、脂肪 7.1 一致。" +
         "蛋白当时没识别出来、存成了 0，按能量倒推是 10.8（Open Food Facts 上一版配方的比例也对得上）。" +
         "名字里的「香菜」其实是 parsley 欧芹，一并改了。整包 290 克烤好是 274 克，份量也按熟重改了。" },
  "uf-mu5y0f76": { name: "Tesco 大蒜香草基辅鸡（2 个装 270g）",
    per_100g: { kcal: 281, protein: 11.2, fat: 20.8, carb: 10.8 },
    portions: [{ label: "1 个 135g", grams: 135 }, { label: "整包 2 个 270g", grams: 270 }],
    default_portion: "1 个 135g",
    why: "2026-09-20 对着 Tesco 官网这款（2 Garlic and Herb Chicken Kievs 270g）核过：" +
         "每 100 克 281 千卡、脂肪 20.8、碳水 10.8、蛋白 11.2、纤维 1.8。" +
         "你原来扫到的 303 千卡和脂肪 27 都偏高——那个 27 其实是「每个 135 克」那一列的 28.2，" +
         "不是每 100 克。蛋白和碳水当时没识别出来、存成了 0，害得 9/17 那天少算了 30 克蛋白。" },
  "uf-mwmqb3o7": { name: "Müller 樱桃果酱酸奶（Fruit Corner Red Cherry，136g）",
    per_100g: { kcal: 110, protein: 4.3, fat: 3.9, carb: 13.8 },
    why: "2026-11-23 对着 Müller 官网核过：每 100 克 110 千卡，一杯 136 克 150 千卡。扫码拿到的 81 是 Open Food Facts 上的错数，碳蛋脂加起来就有 108。" },
  "uf-mwgut7n6": { name: "Sainsbury's Plant Pioneers 海鲜酱素鸭卷（204g）",
    per_100g: { kcal: 187, protein: 8.8, fat: 3.3, carb: 29.5 },
    portions: [{ label: "整包 204g", grams: 204 }], default_portion: "整包 204g",
    why: "2026-11-23 核过：Open Food Facts 上是 2019 年的旧配方（235 千卡、蛋白 14）。现在的标签是每 100 克 187 千卡、蛋白 8.8、脂肪 3.3、碳水 29.5，整包 204 克 381 千卡。" },
  "uf-mwoz6nu0": { per_100g: { kcal: 31, protein: 3.2, fat: 0.4, carb: 2.1 },
    why: "2026-11-23：蛋白存成了 0（Open Food Facts 的错数）。按标签热量 31 倒推约 3.2 克，属于估算。" },
  "uf-mwt25xj8q7k": { name: "好欢螺 柳州螺蛳粉（袋装 400g）",
    per_100g: { kcal: 259, protein: 4.9, fat: 15.1, carb: 25.9 },
    portions: [{ label: "整包 400g", grams: 400 }, { label: "半包 200g", grams: 200 }], default_portion: "整包 400g",
    why: "2026-11-23：你说是好欢螺袋装。英国华人超市页面上 400 克黄袋的标签是每 100 克 259 千卡（按包装里所有东西算，不含煮的水），整包 1036 千卡。碳蛋脂按另一处同款标签 16.3/5.3/27.9 的比例折算，它自己的热量是 279，两处差约 8%。原来是 AI 按煮好的一碗估的 85 千卡。" }
};
