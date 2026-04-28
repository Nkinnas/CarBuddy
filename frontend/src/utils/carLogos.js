// Maps car make names (lowercase) to logo filenames in /logos/
const LOGO_MAP = {
  // Original 14 datalist brands
  bmw: "bmw.png",
  toyota: "toyota.png",
  honda: "honda.png",
  ford: "ford.png",
  subaru: "subaru.png",
  chevrolet: "chevrolet.png",
  nissan: "nissan.png",
  mazda: "mazda.png",
  dodge: "dodge.png",
  audi: "audi.png",
  mercedes: "mercedes.png",
  "mercedes-benz": "mercedes.png",
  volkswagen: "volkswagen.png",
  vw: "volkswagen.png",
  hyundai: "hyundai.png",
  kia: "kia.png",
  // Luxury / European
  porsche: "porsche.png",
  lexus: "lexus.png",
  acura: "acura.png",
  infiniti: "infiniti.png",
  volvo: "volvo.png",
  jaguar: "jaguar.png",
  "land rover": "landrover.png",
  mini: "mini.png",
  genesis: "genesis.png",
  alfa: "alfaromeo.png",
  "alfa romeo": "alfaromeo.png",
  maserati: "maserati.png",
  "aston martin": "astonmartin.png",
  bentley: "bentley.png",
  "rolls royce": "rollsroyce.png",
  "rolls-royce": "rollsroyce.png",
  alpina: "alpina.png",
  // American
  jeep: "jeep.png",
  ram: "ram.png",
  gmc: "gmc.png",
  cadillac: "cadillac.png",
  buick: "buick.png",
  lincoln: "lincoln.png",
  tesla: "tesla.png",
  chrysler: "chrysler.png",
  hummer: "hummer.png",
  pontiac: "pontiac.png",
  mercury: "mercury.png",
  // Japanese
  mitsubishi: "mitsubishi.png",
  isuzu: "isuzu.png",
  // Exotic
  lamborghini: "lamborghini.png",
  ferrari: "ferrari.png",
  mclaren: "mclaren.png",
  fiat: "fiat.png",
  bugatti: "bugatti.png",
  koenigsegg: "koenigsegg.png",
  lotus: "lotus.png",
  // Other
  byd: "byd.png",
  lucid: "lucid.png",
  polestar: "polestar.png",
  smart: "smart.png",
  lada: "lada.png",
  ktm: "ktm.png",
  mitsuoka: "mitsuoka.png",
  // Sub-brands (match by name if user types it)
  amg: "amg.png",
  "mercedes-amg": "amg.png",
  "audi sport": "audisport.png",
  "bmw m": "bmwm.png",
  corvette: "corvette.png",
  viper: "viper.png",
  mustang: "mustang.png",
  "gt-r": "gtr.png",
  gtr: "gtr.png",
  nismo: "nismo.png",
  brabus: "brabus.png",
  hennessey: "hennessey.png",
  mansory: "mansory.png",
  maybach: "maybach.png",
};

const DARK_LOGOS = new Set([
  "amg", "mercedes-amg", "audi", "audi sport", "brabus",
  "cadillac", "jaguar", "ktm", "mclaren", "mustang",
  "nissan", "toyota", "volkswagen", "vw",
]);

export function getCarLogoUrl(make) {
  if (!make) return null;
  const key = make.toLowerCase().trim();
  const file = LOGO_MAP[key];
  return file ? `/logos/${file}` : null;
}

export function isDarkLogo(make) {
  if (!make) return false;
  return DARK_LOGOS.has(make.toLowerCase().trim());
}
