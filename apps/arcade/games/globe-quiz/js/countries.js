// The 193 UN member states: ISO 3166 code (also the flag file in ../flags/),
// ISO numeric id (the shape in world.js, Natural Earth 1:110m), name,
// capital, continent and a familiarity tier (1 well known, 2 middling,
// 3 rarely asked). Countries too small for the 1:110m map carry a marker
// position (lat, lon) and are drawn as a dot. Israel has no capital
// question (its capital is disputed). Places the map draws but the quiz
// never asks about (Antarctica, Greenland, Taiwan, Kosovo, Western Sahara,
// Palestine and other territories) are plain land.
// Pure data: no DOM, imported by the tests.
const ROWS = `
af|004|Afghanistan|Kabul|AS|2
al|008|Albania|Tirana|EU|2
dz|012|Algeria|Algiers|AF|2
ad|020|Andorra|Andorra la Vella|EU|3|42.5|1.5
ao|024|Angola|Luanda|AF|2
ag|028|Antigua and Barbuda|St John's|NA|3|17.1|-61.8
ar|032|Argentina|Buenos Aires|SA|1
am|051|Armenia|Yerevan|AS|2
au|036|Australia|Canberra|OC|1
at|040|Austria|Vienna|EU|1
az|031|Azerbaijan|Baku|AS|2
bs|044|Bahamas|Nassau|NA|2
bh|048|Bahrain|Manama|AS|3|26.1|50.55
bd|050|Bangladesh|Dhaka|AS|2
bb|052|Barbados|Bridgetown|NA|3|13.15|-59.55
by|112|Belarus|Minsk|EU|2
be|056|Belgium|Brussels|EU|1
bz|084|Belize|Belmopan|NA|3
bj|204|Benin|Porto-Novo|AF|3
bt|064|Bhutan|Thimphu|AS|3
bo|068|Bolivia|Sucre|SA|2
ba|070|Bosnia and Herzegovina|Sarajevo|EU|2
bw|072|Botswana|Gaborone|AF|3
br|076|Brazil|Brasília|SA|1
bn|096|Brunei|Bandar Seri Begawan|AS|3
bg|100|Bulgaria|Sofia|EU|2
bf|854|Burkina Faso|Ouagadougou|AF|3
bi|108|Burundi|Gitega|AF|3
cv|132|Cape Verde|Praia|AF|3|15.1|-23.6
kh|116|Cambodia|Phnom Penh|AS|2
cm|120|Cameroon|Yaoundé|AF|2
ca|124|Canada|Ottawa|NA|1
cf|140|Central African Republic|Bangui|AF|3
td|148|Chad|N'Djamena|AF|3
cl|152|Chile|Santiago|SA|1
cn|156|China|Beijing|AS|1
co|170|Colombia|Bogotá|SA|1
km|174|Comoros|Moroni|AF|3|-11.8|43.3
cg|178|Congo|Brazzaville|AF|3
cd|180|DR Congo|Kinshasa|AF|2
cr|188|Costa Rica|San José|NA|2
ci|384|Côte d'Ivoire|Yamoussoukro|AF|2
hr|191|Croatia|Zagreb|EU|2
cu|192|Cuba|Havana|NA|1
cy|196|Cyprus|Nicosia|EU|2
cz|203|Czechia|Prague|EU|2
dk|208|Denmark|Copenhagen|EU|1
dj|262|Djibouti|Djibouti|AF|3
dm|212|Dominica|Roseau|NA|3|15.4|-61.35
do|214|Dominican Republic|Santo Domingo|NA|2
ec|218|Ecuador|Quito|SA|2
eg|818|Egypt|Cairo|AF|1
sv|222|El Salvador|San Salvador|NA|3
gq|226|Equatorial Guinea|Malabo|AF|3
er|232|Eritrea|Asmara|AF|3
ee|233|Estonia|Tallinn|EU|2
sz|748|Eswatini|Mbabane|AF|3
et|231|Ethiopia|Addis Ababa|AF|2
fj|242|Fiji|Suva|OC|2
fi|246|Finland|Helsinki|EU|1
fr|250|France|Paris|EU|1
ga|266|Gabon|Libreville|AF|3
gm|270|Gambia|Banjul|AF|3
ge|268|Georgia|Tbilisi|AS|2
de|276|Germany|Berlin|EU|1
gh|288|Ghana|Accra|AF|2
gr|300|Greece|Athens|EU|1
gd|308|Grenada|St George's|NA|3|12.1|-61.7
gt|320|Guatemala|Guatemala City|NA|2
gn|324|Guinea|Conakry|AF|3
gw|624|Guinea-Bissau|Bissau|AF|3
gy|328|Guyana|Georgetown|SA|3
ht|332|Haiti|Port-au-Prince|NA|2
hn|340|Honduras|Tegucigalpa|NA|3
hu|348|Hungary|Budapest|EU|2
is|352|Iceland|Reykjavik|EU|1
in|356|India|New Delhi|AS|1
id|360|Indonesia|Jakarta|AS|1
ir|364|Iran|Tehran|AS|1
iq|368|Iraq|Baghdad|AS|1
ie|372|Ireland|Dublin|EU|1
il|376|Israel||AS|2
it|380|Italy|Rome|EU|1
jm|388|Jamaica|Kingston|NA|1
jp|392|Japan|Tokyo|AS|1
jo|400|Jordan|Amman|AS|2
kz|398|Kazakhstan|Astana|AS|2
ke|404|Kenya|Nairobi|AF|1
ki|296|Kiribati|South Tarawa|OC|3|1.4|173.0
kw|414|Kuwait|Kuwait City|AS|2
kg|417|Kyrgyzstan|Bishkek|AS|3
la|418|Laos|Vientiane|AS|3
lv|428|Latvia|Riga|EU|2
lb|422|Lebanon|Beirut|AS|2
ls|426|Lesotho|Maseru|AF|3
lr|430|Liberia|Monrovia|AF|3
ly|434|Libya|Tripoli|AF|2
li|438|Liechtenstein|Vaduz|EU|3|47.15|9.55
lt|440|Lithuania|Vilnius|EU|2
lu|442|Luxembourg|Luxembourg City|EU|2
mg|450|Madagascar|Antananarivo|AF|2
mw|454|Malawi|Lilongwe|AF|3
my|458|Malaysia|Kuala Lumpur|AS|1
mv|462|Maldives|Malé|AS|3|3.2|73.2
ml|466|Mali|Bamako|AF|3
mt|470|Malta|Valletta|EU|2|35.9|14.45
mh|584|Marshall Islands|Majuro|OC|3|7.1|171.4
mr|478|Mauritania|Nouakchott|AF|3
mu|480|Mauritius|Port Louis|AF|3|-20.25|57.55
mx|484|Mexico|Mexico City|NA|1
fm|583|Micronesia|Palikir|OC|3|6.9|158.2
md|498|Moldova|Chișinău|EU|3
mc|492|Monaco|Monaco|EU|2|43.73|7.42
mn|496|Mongolia|Ulaanbaatar|AS|2
me|499|Montenegro|Podgorica|EU|3
ma|504|Morocco|Rabat|AF|1
mz|508|Mozambique|Maputo|AF|2
mm|104|Myanmar|Naypyidaw|AS|2
na|516|Namibia|Windhoek|AF|2
nr|520|Nauru|Yaren|OC|3|-0.53|166.92
np|524|Nepal|Kathmandu|AS|2
nl|528|Netherlands|Amsterdam|EU|1
nz|554|New Zealand|Wellington|OC|1
ni|558|Nicaragua|Managua|NA|3
ne|562|Niger|Niamey|AF|3
ng|566|Nigeria|Abuja|AF|1
kp|408|North Korea|Pyongyang|AS|2
mk|807|North Macedonia|Skopje|EU|3
no|578|Norway|Oslo|EU|1
om|512|Oman|Muscat|AS|2
pk|586|Pakistan|Islamabad|AS|1
pw|585|Palau|Ngerulmud|OC|3|7.5|134.6
pa|591|Panama|Panama City|NA|2
pg|598|Papua New Guinea|Port Moresby|OC|2
py|600|Paraguay|Asunción|SA|2
pe|604|Peru|Lima|SA|1
ph|608|Philippines|Manila|AS|1
pl|616|Poland|Warsaw|EU|1
pt|620|Portugal|Lisbon|EU|1
qa|634|Qatar|Doha|AS|2
ro|642|Romania|Bucharest|EU|2
ru|643|Russia|Moscow|EU|1
rw|646|Rwanda|Kigali|AF|3
kn|659|Saint Kitts and Nevis|Basseterre|NA|3|17.3|-62.72
lc|662|Saint Lucia|Castries|NA|3|13.9|-60.98
vc|670|Saint Vincent and the Grenadines|Kingstown|NA|3|13.25|-61.2
ws|882|Samoa|Apia|OC|3|-13.8|-172.1
sm|674|San Marino|San Marino|EU|3|43.94|12.45
st|678|São Tomé and Príncipe|São Tomé|AF|3|0.3|6.6
sa|682|Saudi Arabia|Riyadh|AS|1
sn|686|Senegal|Dakar|AF|2
rs|688|Serbia|Belgrade|EU|2
sc|690|Seychelles|Victoria|AF|3|-4.65|55.45
sl|694|Sierra Leone|Freetown|AF|3
sg|702|Singapore|Singapore|AS|1|1.35|103.82
sk|703|Slovakia|Bratislava|EU|2
si|705|Slovenia|Ljubljana|EU|2
sb|090|Solomon Islands|Honiara|OC|3
so|706|Somalia|Mogadishu|AF|2
za|710|South Africa|Pretoria|AF|1
kr|410|South Korea|Seoul|AS|1
ss|728|South Sudan|Juba|AF|3
es|724|Spain|Madrid|EU|1
lk|144|Sri Lanka|Sri Jayawardenepura Kotte|AS|2
sd|729|Sudan|Khartoum|AF|2
sr|740|Suriname|Paramaribo|SA|3
se|752|Sweden|Stockholm|EU|1
ch|756|Switzerland|Bern|EU|1
sy|760|Syria|Damascus|AS|2
tj|762|Tajikistan|Dushanbe|AS|3
tz|834|Tanzania|Dodoma|AF|2
th|764|Thailand|Bangkok|AS|1
tl|626|Timor-Leste|Dili|AS|3
tg|768|Togo|Lomé|AF|3
to|776|Tonga|Nukuʻalofa|OC|3|-21.15|-175.2
tt|780|Trinidad and Tobago|Port of Spain|NA|3
tn|788|Tunisia|Tunis|AF|2
tr|792|Turkey|Ankara|AS|1
tm|795|Turkmenistan|Ashgabat|AS|3
tv|798|Tuvalu|Funafuti|OC|3|-8.52|179.2
ug|800|Uganda|Kampala|AF|2
ua|804|Ukraine|Kyiv|EU|1
ae|784|United Arab Emirates|Abu Dhabi|AS|1
gb|826|United Kingdom|London|EU|1
us|840|United States|Washington, D.C.|NA|1
uy|858|Uruguay|Montevideo|SA|2
uz|860|Uzbekistan|Tashkent|AS|3
vu|548|Vanuatu|Port Vila|OC|3
ve|862|Venezuela|Caracas|SA|2
vn|704|Vietnam|Hanoi|AS|1
ye|887|Yemen|Sana'a|AS|2
zm|894|Zambia|Lusaka|AF|2
zw|716|Zimbabwe|Harare|AF|2
`;

export const CONTINENTS = {
  AF: { name: 'Africa', color: '#ff9f1c', deep: '#c25e00' },
  AS: { name: 'Asia', color: '#ef476f', deep: '#a3173f' },
  EU: { name: 'Europe', color: '#ffd166', deep: '#c98f0b' },
  NA: { name: 'North America', color: '#06d6a0', deep: '#058a68' },
  SA: { name: 'South America', color: '#b5179e', deep: '#7a0d6a' },
  OC: { name: 'Oceania', color: '#8f6bff', deep: '#5638c4' },
};
export const CONT_ORDER = ['AF', 'AS', 'EU', 'NA', 'SA', 'OC'];

export const COUNTRIES = ROWS.trim().split('\n').map((line) => {
  const [code, num, name, capital, cont, tier, lat, lon] = line.split('|');
  const c = { code, num, name, capital: capital || null, cont, tier: +tier };
  if (lat !== undefined) { c.lat = +lat; c.lon = +lon; c.dot = true; }
  return c;
});
export const BY_CODE = Object.fromEntries(COUNTRIES.map((c) => [c.code, c]));
export const BY_NUM = Object.fromEntries(COUNTRIES.map((c) => [c.num, c]));
