// Problem reports without tracking (tests 400-409). Siphon has no analytics and sends nothing by itself: this keeps a
// small log of what went wrong ON THE PHONE, and the person can send it from Phone Data → Report A Problem, through
// their own email app or Android's share sheet, after seeing exactly what goes. Nothing is ever sent automatically.
//
// - The log: a ring buffer of the last 200 problems (uncaught errors, unhandled rejections, failed saves and loads in
//   store.js / fishlogic.js, native plugin errors, ⚠️ toasts, a crash of the Java side last time). Each entry has the
//   time, build, Android version, phone model, a short message and a short stack. Kept in the app's own files
//   (files/problems/log.json; localStorage when there is no Filesystem), never in a backup (Phone Data's backups hold
//   only the lists; Android's own backup excludes files/problems in data_extraction_rules.xml / backup_rules.xml).
// - Never the person's data: every message and stack goes through scrub() before it is kept, and the whole report again
//   before it is shown. scrub() removes every string the phone's lists hold (tank names, livestock, notes, supplies,
//   anything typed), quoted text, numbers (values), emails, links and file paths, and cuts long text.
// - A crash: SiphonCrash.java writes files/problems/crash.json before the app dies (default uncaught exception handler,
//   installed in SiphonApp); the next start takes it (SiphonProblems plugin, else Filesystem), logs it and offers a
//   calm one-time toast. A page that was open and never got hidden (the WebView died, the phone ran out of memory)
//   leaves the "alive" marker behind, which counts the same way.
// - No network code here: no fetch, XMLHttpRequest, sendBeacon or WebSocket (test409 checks).
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.SiphonProblems = api;
})(typeof self !== "undefined" ? self : this, function () {
  const MAX = 200; // entries kept (oldest dropped first)
  const MSG_MAX = 300, STACK_LINES = 12, STACK_MAX = 1500;
  const LOG_FILE = "problems/log.json", CRASH_FILE = "problems/crash.json";
  const LS_LOG = "siphon/problems.log", LS_ALIVE = "siphon/problems.alive", OLD_LS = "fishroom/problems";
  const T = "‹text›"; // what scrubbed user text becomes
  // record fields that hold codes, ids and dates, not words the person typed (everything else that is a string is theirs)
  const CODE_KEYS = new Set(["id", "uid", "rid", "type", "kind", "unit", "units", "source", "move", "date", "sortKey", "ts", "updated", "added", "created", "at", "species", "group", "waterPreset", "archivedWhy", "sampleKit", "orderId", "importKey", "hash", "photo", "photos", "fx", "op", "list", "status"]);

  // ---------- scrubbing ----------
  // Three layers, so a name that was never saved (typed into a refused form, a file or folder name, a deleted tank) can't
  // get through either: (1) every string and word of the phone's lists, (2) shapes that are never code (emails, links,
  // paths, quoted text, numbers), (3) an allowlist: a word stays only when Siphon's own texts or error messages use it
  // (VOCAB) or it is code (fish_log, getItem, java.lang.IllegalStateException, app.js:12). Everything else is ‹text›.
  const VOCAB = "ab abbr abc abort aborted aborterror about above abs absence absolute accent accents accept accepts access account acidic acknowledge across act actbox action actions active activeelement activetanks activity actnoun actpl acts adapts add adddays added addeventlistener adding address addrow adds addtank addtankbtn ae african after again against age aggr aggregate ago agree ahead air airpump al alarm alarms alert alerts align alive alk alkalinity all allnames allow allowed allsame alone alpha alphabetic already also alsosummary alt always am amano amazon amber ammonia ammonium amount amounts amp amphibian amphibians amt amtc an analyte and android android's animal animal's animalid animalmode animals announced another ansclose answer answered answering answers anubias any anyever anything anyway anywhere ap apart api apk apos app app's appendchild apple application applyops approximate apps appurlopen apr april aquabid aquarium arc arch archbtn archive archived archivedhtml archiving are area aren aren't args argument aria arial arithmetic armed armedat armfor armfresh around arr arralive array arraybuffer arrcancel arrdate arrdoa arrival arrival's arrive arrived arrivehtml arrnote arrowleft arrowright arrsave as asc ascending ask askbtn askconv asked askedsettings askhtml asking asks asktext aspect assign assistant assistant's async at attached attanklimit attempt attention attn attnchip attnhtml attnon attr attribute au auction aug august auth autherror authority authorization authorize auto autobackuptry autocomplete automatic autoprev autorestore autoshare av available avg await away axolotl back backbutton backdated backed backend background backing backs backup backup's backupexported backups bad badge badleft bags band banner bar bare barlab barlocked bars base baseline basically bc bcat bclub bd bdate be beach bebay because become been before beforeend behavior behind being belongs below berried beside best beta betta better betty between bexpo bfb bfor bg bichir bid big bigcolor bigint billing binsta birth bitmap bits bk bl black blank blfs blivenote blob block blocked blocks blockshtml blood blue blur blurred bn bnote body bom boolean border born boron both bottles bottom bought boughtof bounds bow bowfront bowl box boxes bplatform bprice bqty br brackish branch breakdown breakdown's breakdowns breeder breeding brightness bring broken brought browser browsers bsave bseller bsex bshop bspecies bstore bsup bsupname bswap btn build buildinfo builds bulb bundle bundled burst busy busykey busymark but button button's buttons buv buy buycfg buyer buying buymore buyopen buys bwhat bwhatsel bx by byid byperiod bytes ca cache caf cafe calc calcctx calcctxnow calcium calcon calcopen calculator calculators calcvol call callable callback called callservice calltimeoutms came can can't cancel canceled cancelled cancelorder caneditlog canister cannot canshare canstep cant canvas cap capacitor capacity capfuls capital capitalized capitals carbonate card card's cardhost cardinals cards cardview care caridina carlo carpet carry cartridges casa case cast cat catauto catch catchg category catfish catline catopen catraw cats catselect caught cause cb cc ce ceil cell cells cent center cents cf cfg ch change changed changes changing channel characters charged charset chart charthtml charts check checkbox checked checker checking cherry child chiller chillers chip chiprow chips chk choice choose chosen cichlid cichlids circle clam clash class classes classlist classname clean cleaned cleaning cleanplants clear cleared clears clearsamples cleartimeout click client clip clipboard clock close closed closes closest closing cloud cls club cm cmp cmps cmpw cn cname cnt cntstr co coach coachbub coachdim coachnext coachring coachskip coachstep coachtext coachtitle cobra code codepointat col coldwater colony color colours cols column column's columnheader columns com combined come comes coming comma commas comment comments commit commitedit common community compact compare comparison completed compute conc concat concurrent conditioned conductivity conf config confirm confirmarch confirmcancel confirmdel confirmed confirmkey confirms confirmsupdel conflicts conn connect connected connection const constructor consumed container container's contains content continue contract control controls conv conversation copied copies copy copytext corydoras cost could couldn't count counted counters countnote countof counts course cover covers cr crab craigslist crash crashdays crashedsince crawfish crayfish created createelement createobjecturl critter crowd crypto cryptocoryne crypts crystal cs css csv csvcell ctx cu cubes cunit cur current cursor cust custom customelements customevent customkey cut cuts cv cw cx cxacts cxchip cxchips cxck cxconv cxcopy cxcrow cxeq cxerr cxfrom cxg cxh cxk cxlink cxnote cxout cxr cxrate cxseg cxshape cxtab cxtabs cxtank cxti cxtn cxv cy cyl cylinder da daily damaged damt dan danger dark dart dasharray dashboard dashed data database datadamaged datalist dataopen dataset datatitle dataview date dates datetime day day's dayr days daysbetween daysbetweenmeals daystartms db dbcb dbe dc dd de dead dec december decides decimal decimals decisions decoration dedd deduped deep deeply def default defaultcat defaults defined deflate defs deg del delbusy delete deleted deletes deleting delhezi delim delimited delnote denied depth desc descending describedby description dest destid destination dests detail details detailshtml detailstitle developer device devices dflt dgh dialog dialogtitle diameter did didn't diet diff differ different differs digit digits dim dimensions dimh diml dimmed dims dimu dimunit dimw dir direction directory disabled discard discarded disconnected discord discus disk dispatchevent display dispv dissolved div divide divider dkh dl dle dmy dnew dnewu dnum do doa doc docs document documents does doesn doesn't dollar dollars dom don don't done dose doseall dosed dosedon dosedtoday dosedue doseform dosehist dosen doses doseunits dosing double doubled down download downloaded downloading downloads dper dperu dprod drag draw drawable drawn draws dream dreams driftwood drive drivebackup drop dropbox dropped drops ds dst due dueof duetxt dunit dupes duplicate duplicates duration during dx dym dymq each eachtext eaf earlier earliest early easy ebay ebe ec ed edbase edcancel edge edit editbtn editcheck editdelhtml edited editfields editing editinput editlist editlog editlogeid editlogheader editloghtml editnote editnum editoptions editor editrequired edits editshown edittankhtml edkey edsave edsig edtop eee eef eff effect eid el elabel element ellipse else elsewhere em email emailapp emersed emof emoji empty emptyhtml en enabled enclosure encoding end ended endlicher's endrow ends endswith enough enter entity entitylabel entries entry entry's env equals equipment equipmentlist er erow erows err error errors errs es esc escape esec estimate ev eval even event events ever every everyone everything everywhere ex exact exactly example exceeded excel except exception exec exist existing exists exp expanded expect expected expense expenses expired expires expiring expiry explore expn expo export exported exporthtml exportopen extended extends externalstorage extra extrabtn extrahtml extrastatshtml fa facebook faff fail failed failtxt failure fallback falling false family fancy far fast fastdays fasting fastsec fat fb fbaddr fbcard fbcopy fbd fbk fbnow fbrestore fc fd fdate fe feature feb february fed fee feed feedback feeddays feedinfo feeding feedings feedn feedstatus feedtext feeof feeoke fees fegaussianblur females fern fertili fertilizer ferts fetch fettuccine few fewer ff ffb fff ffffff fh field fieldhtml fields figcaption file filename fileprovider files filesystem fill filled fills filter filterlast filters final finally find findindex finds fine finish finished fins fire first firstelementchild firsterr firstinstall firstms firsttank fish fishkeepers fishlocal fishlog fishlogic fishroom fishroomcard fishstore fit fitcls fits fittoast fix fixed fixes fk fl flabel flagged flags flakes flat flatmap flex flm floater floating floor flourish flow flush fmt fmtcount fmtdate fmtdose fmtg fmtmoney fmtnum fmtq fmtval fn fnote fo focus focuskey fold folded folder foldercopy follow follows font food foot footarch footer footerhtml foothtml for force fore foreach forget forgotten forhtml foritems form form's format formatlog formats formkey forms forval found founders fr free fresh freshwater fri fridays friendly frog frogs from fromcodepoint fromentries froml fromnote front ft fu full function fut future fx gact gal gallons gap gaps gbtns gd gdanother gdback gddone gdfinish gdkind gdnext gdq gdskip gdsp gdsphtml gdspon gdspx gdvol gdwc gear gearacts gearactsel gearall gearbadge geardue gearhtml gearn gearword general get getattribute getboolean getcardsize getcontext getdate getelementbyid getgridoptions getitem getlong getminutes getpro gets getstring getutchours gh gi gigas github githubusercontent give given gives glance gmail go goes going goldfish gone goneat good google google's got gotanks gr gradientunits grant granted graph grapheme gravel gravity grayscale green grid ground group groups grow grows gt gu guess guide guide's guided guidehtml guides guidestart guppies guppy gw ha ha's haauth habitat hacard had hadov half halves hand happened happy hard hardness harlequin has hasactivity hash hasn hasn't hasphoto hasplatform haspopup hasrange hasrow hass hasscript hassource hasspent have haview hbtns hdord head header headhtml heading heater height held help helpers helps helvetica here here's hh hi hid hidden hiddennotes hide hidetank hidetoast hiflash high hils hint hirow hist history hob hold holdpush holds home hook hooks host hour hours how href hrng hrs html htmlelement http https humidity hydrodynastes ic icon id idea ids idx ies if ignored ignoring il illegal image images img imp impeller import important importbtn importcard imported importedat importer importing in inapp incl include includes index indexeddb indexof inert inflate info infob inhabitant inhabitants inherit ini initial initials ink inline inlinestr inner innerhtml innotes inp inper input inputmode inputs inr ins insall insertadjacenthtml insertbefore inset inshtml inside insight insightn insights instagram install installdays installed instance instantiation instead intake intent inter interface internal internet interrupted into inu invalid invert invertebrates inverts invisible invoke inwhat io iodide iodine iron is isanimal isarray isempty isfinite isinteger iskitt isn isn't isnan isnativeplatform isnew iso isobj issale istag istrade istxn it it's item item's itemfooterhtml itemkey itemmodalhtml items iterable its itself jamie jan january jar jars java jinja jn jnbtn jncard jndates jndl jnfield jnfrom jngo jnhtml jnkept jnl jnmodal jnnext jnnote jnon jnopen jnper jnpgs jnprev jnprint jnsave jnshow jntank jnto job join joined joins journal jpeg jpg js js's json jul july jun june just justdone justify keep keepmsg keeps kept keptby key keydown keys kh kicker kind kind's kindlabel kinds kit kits kl know known knows kuhli kv kyle lab labcol label labelledby labels lake lands landscape large last lastbox lastby lastcat lastcrash lastd lastday lastdose lastelementchild lastfed lastfilter lastgood lastgoodat lastgoodname lastgroup lasthash lastindexof lastm lastmailto lastmonth lastok lastphotoshash lasttap lasttest lasttestdate lastundo lastwc lastyear late lateof later latercount latest latetext launched launchms lay layout layoutsaved layoutundo lazy lb lbl lbtns lclose le leaf least leave leaves leaving lecancel led left len length lesave less let lets letter letters letterspacing level lf lfs lhead li light lights like likeliest lim limit limitwarn line lineargradient linebtns lines linewrap link linked links list listed listof lists live livebearer livebearers livecats lives livestock living lk ll ln lo loach load loaded loading lobster local localecompare localhass localnotifications localstorage location lock locked lockhtml lockrun log log's logbtn logedit logeid logformhtml logged logging logids logline logo logopts lograw logs logvia loki long longer longest look looked looking looks lose loss lossadd lost lots lovelace low lowered lowers ls lsgone lsgonelist lsinfo lsinfotxt lsname lsnames lson lsrow lt ludwigia lv ma made madegone maderid magnesium mailto main maintain maintenance major make makes makesrow making mamt many map mapping mar march margin marine mark marked marker market marketplace marrive master match matchall matched matches matching math mattn mattnchip mattnclear max maxasks maximum maxlength may maybetips mb mbar mbars mc mcfs mchart mchip mcmp mcmps mcount mcountrow mcv md mdays mdot mdrill mdy me meach mean means meanwhile measure measured measurement med media medication medicine medium meds meet memo memory menlo mentry mentryamt mentrybtns mentrydel mentryedit meq merged mergeplants message messages meta method metric mevery mfee mfootbtns mg mgear mgf mgmore mgrp mhbtns mhead mhl mi micro mid middle midnight mime min mind mine minmax minus minute miss missing mistake mitem mix mkind ml mlabel mlock mm mmf mmm mmneed mmodal mmonth mmsep mmt mname mnames mnav mnavmid mnext mnote mo mocents modal mode model modification modified module moline molt molted molters moltinfo mom moment moments mon mondays money money's moneyattn moneybuy moneybuyn moneyctx moneydrillhtml moneyexport moneyfilter moneyfirst moneyfit moneygroup moneyjournal moneymodalhtml moneyopen moneyorderhtml moneyorders moneypernow moneypref moneypro moneyq moneysale moneysalen moneysales moneysettings moneyspends moneytab moneytile moneytilecard moneytilehtml moneytxnn moneytxt moneyunpriced moneyviewkey monospace monte month monthly months monthsel morder mordersclear mordhead mordtitle more morehtml morenotes morning most mountform move move's movebtn moved moveindex moves movetank moving mper mperbtn mperrow mpertable mperu mplock mpmonth mprev mpyear mq mr mrename mrncancel mrngo mrnnext mrnto mrow mrowbtn mrsub ms mseg msetpanel msettings msfb msfs msg msgicon msgtitle msheet msort msortar msr mstep msub msubtabs msum msumc mt mtab mtable mtabs mtba mtbb mtbc mtfa mtfb mtfd mtfe mthb mthead mtile mtitle mtoday mtwrap mtxl munit mussel must mustn muted mv mvcancel mview mviews mvnote mvq mvqmsg mvqwarn mvsave mw mwc mwof mwp mwpw mww my nabu name named namefor namekey names nana nandroid nano narrow narrower narrowest native nativepurchases nav navigator nbuys nd near nearest need needed needs needstext neg negative neo neocaridina neon nerite nested net network neue never new newcount newdose newer newest newlabel newtankname next nextcloud nextfeed nextwc nfkd nh nice nicedate nicelog night nightly nightr nin nip nips nitrate nitrates nitrite nitrites nk nm no non none nonename noopener noprice nor normalize normhead not notank note noted noteline noteproblem notes noteshown notests notetxt nothing notice noticed notification notifications notify noto noun nout nov nova november now nowhere nowrap npm nsales nsiphon ntrades nu null num number numbers numeric numkind numlabel nums numv nw oarrive object observations ocancel oct octet october odd of off offer offered offerup officedocument offrow offset often ok okcount okdate okmsg oknum ol old older oldest oldname on onbbadge onbcheck onbchip onbchips onbdone onbdots onbempty onbfix onbguideopen onbhint onbkind onblead onblinks onbmodal onbnav onboarding onbon onbor onbpreset onbq onbsample onbsize onbspr onbspres onbstep onbsum onbtag onbtags onbtime onbw once onclick onclose one onedrive ones online only onopen onphone onthetrunk onto oor oorn op opacity open opendays opened opener opening opens opentank openurl openxmlformats operation ops option optional optlong opts optstring or ord order order's orderarrival ordered orderhtml orderid orderlist orderof orders ordershead orderson ordersopen orderstate ordtxt org orig orp other others otherwise otocinclus ou out outc outhtml outline outof outopen outrange outside outv ov over overcount overdue overflow overlay overlayinert overlimitin owed own owned owner ownerdocument ownnote owns oxygen oz package packs pad padding pads padstart page page's pagehide pages paid paint pair pairdelete pairs pan panda panel paraguard param parameter parameters params paramstxt parentnode parse parsebackup parsed parseint parseplantnote part partner partnersummary parts passed past paste pastebox pastecancel pastego pasteopen pastetext path pattern pause paused payload payment pbar pc pcancel pct pctin pctof pctstr pd pdf pellets pending per percent perdose perhtml period period's periods permission person person's personname pertablehtml perunit perwords pg pgo ph phbanner phbtn phfill phfollowmove phone phone's phones phorph phorphdel phosphate phosphates photo photonote photos photoshash phrid phrow phthumb phv pick pickcancel picked pickedfile picker picks pickyear pictographic picture pictures piece piece's pieces pill pinches pipe pk pl place placeholder plain plan planned plant plant's planted plantid plantids plantkey plants plantsedhtml plat platform platformname platformof platforms play play's playbook plbar plbodyhtml plc plcanon plcell plcl plclick plcur pleco pled pleditorhtml plgrid plhh plhist plhistclose plinput plkey plmap plmerged plmini pln plname plnoten plopen plpick plput plrestore plreview plrow plrowhtml plrows plrw plstate plstrip plswap plt pltag pltagstxt plugin plugin's plugins plundo plural plurals plus pluto plwhere pm pn png po point pointer points policy polite poly polygon polyline pop popstate popup popup's popups pos position possible post posted potassium ppb ppm ppt pr prawn prazipro pre pred pref prefix preserveaspectratio preset presetname presetof presets press pressed pretty prettyin prev preview previewfree previewing previndata previous prevper prevsettings price priceerr priceid primary prime print printable privacy private pro probaddr probcard probclear probclose probcopy probcount probe probemail probenv probform probhead problem problems problog probmeta probopen probpreview probpriv probshare probsheet probsize probtitle probuy probwhat procard proclose product profeats profile proforall proget progressbar prolimit prolimithtml promise pronote propaid properties property propreview proprice prorestore prosheet proshot proshotcap proshotimg prostatus protitle proto prototype provider providers ps psales pspends ptext ptitle pts pu pump pumps punpriced purchase purchasecfg purchased purchasemodalhtml purchases pure push pushed pushes put puts putting pv pvbar pvimg pwc px py qask qb qdays qdonet qn qsince qt qty qtyhtml qtyof qtyph quality quantity quar quarantine quardone queries query queryselector queryselectorall question questions queue quick quickhtml quiet quot quota quotaexceedederror rack rackwc rackwchtml radialgradient radio radius ramp ramshorn ran range rangeat ranges rasbora rasboras rate ratecard rateplay rates rating ratio raw rawls rawt rawtitle rd rdz re reach reached reaches read readable readdate reader readfile reading readings readnum readonly reads readwrite ready real realdate reason received receiver recent recenthtml recentmore recentnewest rechecked record record's recorded records recount recounted recounts recovered rect rectangle recursive red reddit redox redraw redrawing redraws reduce reef reels reference refill refilled refresh refunded refusal refuse refused region regions regular reject rejected rekeyed releases rels remarks remcard remclock remd remembers remh remhint remind reminder reminderqueued reminders remk remkinds remkindsl remoff remopts remote remove removeattribute removed removeitem removeitemcore removelog removes removesample remquiet remquiethint remquietl remsettings remstatus remstyle remstylehint remstylel remtest remtime remtoggle rename renamed renamedfrom renames render rendered renders reopen reopened reopens repaint repeat repeated replace replaced replacefirst replacement replaces replacewith replays reply report repos reptile reptiles request required res resize resolve resolves resource response rest restore restorebtn restored restores restoring result results resume retailer retryms return returned returns reverse reverted review reviewed reviews revoke revokeobjecturl rf rfile rfl rfolder rgba rhdayhi rhdaylo rhnighthi rhnightlo richitems rid ridfor ridof rift right ring risehtml risen rising river rm rn rnd roboto rock role room roomcardbase root rotala rotate rotundifolia round rounddose rounds route row row's rowid rowkey rownameof rownums rowp rows rowsfor rowsnow rowx rpaid rr rule rules run running runs runtime rv rvcrashsince rvdayof rvload rvsave rvt rw rwc rwccancel rwcsave rx ry safe safety said saidsummary sal sale sale's salecfg salefor salemodalhtml salemore saleopen sales saletype salinity salpha salt saltwater same sample samplekitbanner samples sampletank sans sat saturdays save savebar saved savedose savedosenote savefile savelogedit savemove saverackwc saves savetank savevol savevolnote saving say says sbuyer sc scale scaling scat schedule scheme school sci scoops scope screen script scripts scroll scrolling scrollintoview scrolltop sd sdate sdk seach search searchbtn searchhtml second secondary seconds sect section sections security sedit see seen sees seg segb segmented segoe segr segs segstart sel select selected selector self seller sellerof selname selval selwhat send sensor sent sep separated september serial serif serious server service serviced session set setattribute setbackgroundresource setcolorfilter setconfig setint setitem sets settextviewtext settimeout setting settings settingsdoc settingshtml setup setups several sex sf sfee sfeewarn sfmono sfor sg sh sha shacts shaddphoto shadow shadowroot shape shapes share sharebtn sharecard shared sharedata sharedstrings shareloadphoto shareon shareopts sharepaint sharepdf sharepng sharereadphoto sharewebok sharing shbtn shcanvas shchip shchips shdl shead sheet sheetcard sheetfile sheetimp sheetpick sheets sheettpl shgear shgo ship shipping shl shlab shlayout shlayouts shmark shmodal shop short shortened shortmoney shorttank should show showchips showed showing shown shownote showpreview showqty shows shpainttok shphoto shphotop shprev shpro shrimp shrimps shrimptanks shrink shrinks shsave shshow shsub shsw shtheme shthemes si sibox siclose sicols side sides sideways sidraw sifile sig sight sign signcls signed signin signing signmoney signout silent similar simpledateformat simply since single siopt siphon siphon's siphonbackup siphonphotos siphonphotosplugin siphonproblems siphonreminders siphonreview siphonwaterwidget siphonwidget siprog siq sisample sishow sistats sistep sisum sitanks sitanksheets sitip siundo size sizenum sizes sizing skip skipped skips sky sl slice slim slot slow sm small smaller smoney smooth snail snails snakey snapshot snooze snoozes snote so soft sold solid solids some something soon sopen sort sorted sortkey sortrows source sp space spaces spacing spacingdays spacts spall span spbox spbtn spcancel spcard spchip spclose spconf spconflicttxt spdel spec species speciesinfo speciessearch speciestips specific spedhtml spedrows spend spendcat spends spent spformput spformtargets spformwater spg spgal spgrid sphead sphidden sphide spid spinfo spk spkname spl splatform splice spline splink split spmore spnames spno spnote spoff spoken spon sponge spopt spot spp sppick sppl spq sprange spraw spread spreadsheet spreadsheetml spres spreshtml spreview sprice spring sprow sprowout sprows spsave spsec spset spsig spsug spsugbox sptargets sptg sptgt sptip sptips sptipshtml sptipson sptk spundotoast spunits spunlink spuse spwarntxt spwatertxt spyes spyesall sq sqclear sqlite sqty square src sres srowname ssave st stable stablerid stack stage staged stageerr stages stale stalled stamp stamped start startadds started startednote starter starting starts startswith stat state stateof states stats status statushtml stay stayed stays stddeviation stem stems step stephenevans steps sticky still stock stone stop stopped storage store stored stories story str straight stream string stringify strip stroke structure style styles stype sub subclass subdef subject subkey subs subscribe subscription subshort subtitle success such sug suggest suggested suggesthtml suggestion suggestions suggests suggesttargets suits sum summary summaryfor sun sundays sup supadd supbump supdec supdel supdelete supedit super suphtml supinc supinfo supkey suplist supn supopen suppl supplier supplies supplieshtml supply support supported supporting supq supqty suprow supsave supsubmit survives svg swap swhat swing swings switch sword symbol sync synced syncing synckind syncline syncs syntax system sz tab tabindex table table's tables tablet tablets tablist tabok tabpanel tabs tabular tag tags take taken takes taking tank tank's tankdose tankid tankkey tanklist tankmaphtml tankname tanknameof tankof tanks tanksbyid tanksel tankshort tankuid tap tapped tapping taps taptrusted target targets targetsat task tasks tax taxes tc tdayhi tdaylo tdf tdose tdosed tdosedl tds teal tells temp temperature template tempunit tend test testcharthtml testdays testdue tested tester testers testinfo testing testn tests tetra tetras text textarea textcontent tfit tg tgt th than thank that that's the their them theme then there there's these they they're thing things third this thismonth thisyear those thread three thrive thriving through throw throws thu thumb thumbnail thursdays tid tidied tidy tie ties tile tile's tilehtml time timed timeout timeoutms timer times timestamp timezone tiny tip tipdots tipicon tipnext tips tipsafterrestore tipscard tipskip tipsopen tipsseen tipstep tiptext tiptitle title titlehtml titlename titleshort tk tlab tlname tm tmp tn tname tnighthi tnightlo to toast toastact toastmsg toastsuffix toasttext toasttimer toastundo tocsv today today's todaychip todayhtml todaystr todo todose tofixed toggle toha toisostring tok token tokens tol tolocaledatestring tolocalestring tolowercase tombstone tomorrow tonight too took toosoon top tophone tostring total totals touch touchend touchstart touppercase tour tp tpl tr track tracked tracking trade traded trailing transactions transactionupdated transform transition translate transparent treat treatdonehtml treatment treatment's treatments treatn treatnote treatrun treats tree trend trendn tries trim trim's trimbox trimform trimlbl trimmed trimpl trims trimsel trimwhat tropical true trunk try trysamples ts tsp tstat tsub tsv tu tubs tue tuesdays turn turned turns twice two twoline twostep txn txnmore txt txtv type typed typeof typical typing ua ufe ufeff ui uid uint ul unarch unarchive unauthorized unavailable uncaught unchanged uncounted undated undefined under undo undoing undoms undone undoops undoquiet unexpected unexpectedly unfinished unhandledrejection uniform unit unitcard unitdef unitof units unknown unless unlimited unlock unlocked unlocks unnamed unpriced unreadable unsubscribe unsupported untested until untouched uom up upd update updated updates upside uri url urlencoded us use used usepick user userspaceonuse uses usevol usual usually utc utf uv vac val valid validdata validdate vals value valuemax valuemin valuenow values var variant vb vd vdu vector vending vendor version vertical vh via view viewbox viewer viewport viewtabs virtual visibilitychange visible vl vnd vol volcalc volgal volhint volu volume volumeunit vou vs vu vw wafers wait waiting waitms waits wall want wanted wantfocus warn warnc warned warning warnings warntile was wasn wasn't water waterparams waterpreset wavemaker wavemakers way ways wc wcamt wcamtu wcax wcdays wcdose wcgal wchart wcmin wcn wcpct wcq wcs wcwrap wd wdays web webkit webshare websocket webview wed wednesdays week weekday weekly weeks weight welcome welcomehtml wendtii went were what what's whatever whathtml whatlist whatnames whatnot whatoptions whatph when whenever where whether which whichever while white who whole wholly whonote whose why wid wide widget widget's widgetkit widgets widgettanks width widths will window windows winner wins with within without withunit won won't wood word words work workbook worked worker working works worksheets would wp wparam wpname wpresets wps wpunit wrap wrapping write writefile writes writetext written wrong wrote wrows ws wt wv www xl xls xlsx xmidymid xml xmlns xxxx year year's yearlocked years yearsel yes yesterday yet ym ymadd ymd you you'll you're young your yours yourself yr yrpick ys yy yyyy za zero zerorow zip zoom"; // generated by scripts/problems-vocab.js
  const VOCAB_SET = new Set(VOCAB.split(" ").filter(Boolean));
  const CAPS = new Set(["JSON", "HTTP", "HTTPS", "URL", "URI", "UTF", "API", "SAF", "ID", "PNG", "CSV", "TSV", "XLSX", "PDF", "OK", "IO", "NPE", "OOM", "DOM", "SDK", "WC", "QT", "PH", "GH", "KH", "SG"]);
  const norm = (s) => String(s == null ? "" : s).normalize("NFC").replace(/[’‘`´]/g, "'").replace(/[“”«»]/g, '"');
  // every word the person typed into the phone's lists (summaries and every string field of the records, deep), lower
  // case; a message's word that is one of them goes, even when Siphon's own texts use it too ("Blue Dream")
  const STOP = new Set("to of in on at is it an or by my no the and for with from into this that not off all one two was has had are but can new old big day".split(" "));
  function dictFrom(lists) {
    const out = new Set();
    const add = (s) => {
      for (const w of norm(s).toLowerCase().split(/[^\p{L}\p{N}']+/u)) {
        const t = w.replace(/^'+|'+$/g, "");
        if (t.length < 2 || !/\p{L}/u.test(t)) continue;
        if (!STOP.has(t)) out.add(t);
        for (const part of t.split("'")) if (part.length >= 2 && /\p{L}/u.test(part) && !STOP.has(part)) out.add(part);
      }
    };
    const walk = (v, key, depth) => {
      if (depth > 6 || v == null) return;
      if (typeof v === "string") { if (!CODE_KEYS.has(key)) add(v); return; }
      if (Array.isArray(v)) { for (const x of v) walk(x, key, depth + 1); return; }
      if (typeof v === "object") for (const k of Object.keys(v)) { if (/^photo|^img|data$/i.test(k)) continue; walk(v[k], k, depth + 1); }
    };
    for (const name of Object.keys(lists || {})) {
      const l = lists[name];
      if (!Array.isArray(l)) continue;
      for (const item of l) {
        if (!item || typeof item !== "object") continue;
        add(item.summary);
        let d = item.description;
        if (typeof d === "string") { try { d = JSON.parse(d); } catch (e) { add(d); d = null; } }
        walk(d, "", 0);
      }
    }
    return [...out]; // no cap: every word is checked, short ones too
  }
  // the dictionary as a Set, made once per dictionary array (the app hands the same array until the lists change)
  let dictKey = null, dictSet = null;
  const userWords = (dict) => {
    if (!dict || !dict.length) return null;
    if (dict !== dictKey) { dictKey = dict; dictSet = new Set(dict.map((w) => norm(w).toLowerCase())); }
    return dictSet;
  };
  const isUserWord = (core, set) => {
    if (!set) return false;
    const low = core.toLowerCase();
    if (set.has(low)) return true;
    return low.split(/[^\p{L}\p{N}]+/u).some((p) => p.length >= 2 && set.has(p) && !STOP.has(p));
  };
  // one word or token: kept only when it is Siphon's own word, or code
  function keepToken(t) {
    if (!/\p{L}/u.test(t)) return true; // punctuation, #, ·
    const core = t.replace(/^[^\p{L}\p{N}_$]+|[^\p{L}\p{N}_$]+$/gu, "");
    if (!core) return true;
    if (/^‹\w+›$/.test(t.replace(/[^‹›\w]/g, ""))) return true;
    if (/^[\w$.-]+\.(?:js|java|kt|html|json|txt):#?\d*(?::\d+)?$/.test(core) || /^[\w$-]+\.(?:js|java|kt|html|json|txt)$/.test(core)) return true; // code file
    if (/^[a-z_$][\w$]*_[\w$]*$/.test(core)) return true; // fish_log
    if (/^[a-z$][a-z0-9$]*[A-Z][\w$]*$/.test(core)) return true; // getItem, applyOps
    if (/^[A-Z][A-Za-z0-9]*(?:Exception|Error)$/.test(core)) return true; // IllegalStateException, TypeError
    if (/^(?:[a-z][\w$]*\.)+[A-Za-z_$][\w$]*$/.test(core) && /[A-Z_]/.test(core)) return true; // java.lang.Foo, org.json.X (a host name has no capitals)
    if (/^[A-Z][\w$]*\.[\w$.]+$/.test(core)) return true; // SiphonWidget.refresh, Store.load
    if (CAPS.has(core)) return true;
    const low = core.toLowerCase();
    if (VOCAB_SET.has(low)) return true;
    // a plain word: also its simple forms (Couldn't → couldn't, Tanks → tanks, Logged → logged)
    return /^[\p{L}']+$/u.test(core) && (VOCAB_SET.has(low.replace(/'s$/, "")) || VOCAB_SET.has(low.replace(/s$/, "")) || VOCAB_SET.has(low.replace(/(ed|ing)$/, "")));
  }
  // a code location like app.js:279:12 or (MainActivity.java:31) keeps its numbers
  const LOC = /([\w$.-]+\.(?:js|java|kt|html|json)):(\d+)(?::(\d+))?/g;
  function scrub(text, dict, max = MSG_MAX) {
    let s = norm(text).replace(/[\u0000-\u0008\u000b-\u001f\u007f\ue000-\uf8ff]/g, " ");
    const users = userWords(dict);
    s = s
      .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "‹email›")
      // the app's own files keep only their name: https://localhost/card/shared.js:12 → shared.js:12
      .replace(/(?:https?|capacitor):\/\/localhost\/(?:[\w.-]+\/)*([\w.-]+)/gi, "$1")
      // any other link, with whatever path follows it (spaces included, up to the end of that part of the message)
      .replace(/\b(?:https?|content|file|blob|data|intent|mailto|capacitor|ftp|ws|wss):[^\n)"<>]*?(?=$|[\n)"<>]|[,;:]\s|\s(?:at|in|on|for|to|from|was|is|failed|because)\b)/gi, "‹link›")
      // any other path to a code file keeps only the file's name
      .replace(/(?:\/[\w.-]+)+\/([\w.-]+\.(?:js|java|kt|html))(?=[:\s)]|$)/g, "$1")
      .replace(/(?:^|\s)\/(?:[^\s)"'<>]+)/g, " ‹path›")
      .replace(/"[^"\n]{0,200}"/g, T)
      // 'single quoted': kept only when it is a property name in code ('name', 'toFixed'); anything else is text
      .replace(/(^|[\s(:=[,])'([^'\n]{0,200})'(?=$|[\s).,:;\]])/g, (m, pre, inner) => (/^[a-z_$][\w$]{0,40}$/.test(inner) ? m : `${pre}${T}`));
    // numbers are values (a pH, a count, a price): # instead, except in code locations
    const keep = [];
    const tag = (i) => String.fromCharCode(0xe000 + i); // a private-use character: no letter, no digit
    s = s.replace(LOC, (m) => { keep.push(m); return tag(keep.length - 1); });
    s = s.replace(/(?<![\p{L}\p{N}_])[-+]?\d+(?:[.,]\d+)*(?![\p{L}\p{N}_])/gu, "#");
    // the allowlist: any word that isn't Siphon's own or code goes; a token with a slash in it is a path
    s = s.split(/(\s+)/).map((tok) => {
      if (!tok.trim()) return tok;
      if (/[\\/]/.test(tok.replace(/[\ue000-\uf8ff]/g, ""))) return "‹path›";
      // keep the punctuation around a word: "(reading" → "(" + word
      const m = /^([^\p{L}\p{N}_$‹]*)(.*?)([^\p{L}\p{N}_$›]*)$/u.exec(tok);
      return !isUserWord(m[2], users) && keepToken(m[2]) ? tok : `${m[1]}${T}${m[3]}`;
    }).join("");
    s = s.replace(/[\ue000-\uf8ff]/g, (c) => keep[c.charCodeAt(0) - 0xe000] || "");
    s = s.replace(/(?:‹text›[\s,·:;'-]*){2,}/g, `${T} `).replace(/\s+/g, " ").trim();
    return s.length > max ? `${s.slice(0, max - 1)}…` : s;
  }
  // a stack: only lines shaped like code locations: JS "at f (x.js:1:2)" / "f@x.js:1:2", Java "at a.b.C.m(C.java:12)"
  // or "(Native Method)"; the function name only when it is an identifier
  const FRAME = /^(?:at\s+)?(?:async\s+)?([^\s()@]*?)\s*[@(]?\s*(?:[^\s()]*?\/)?([\w$.-]+\.(?:js|java|kt|html)(?::\d+){1,2}|Native Method|Unknown Source(?::\d+)?)\)?$/;
  function scrubStack(stack, dict) {
    if (!stack) return "";
    const out = [];
    for (const raw of String(stack).split(/\r?\n/)) {
      if (out.length >= STACK_LINES) break;
      let l = norm(raw).trim();
      const cause = /^Caused by:\s*([\w$.]+)/.exec(l);
      if (cause) { out.push(`Caused by: ${keepToken(cause[1]) && !isUserWord(cause[1], userWords(dict)) ? cause[1] : T}`); continue; }
      l = l.replace(/(?:https?|capacitor):\/\/localhost\//i, "/");
      const m = FRAME.exec(l);
      if (!m || !(/^at\s|@/.test(l))) continue;
      const fn = m[1] && /^[\w$.<>[\]]+$/.test(m[1]) && !isUserWord(m[1], userWords(dict)) ? m[1] : m[1] ? "‹fn›" : "";
      out.push(`at ${fn ? `${fn} (${m[2]})` : m[2]}`);
    }
    const s = out.join("\n");
    return s.length > STACK_MAX ? s.slice(0, STACK_MAX) : s;
  }

  // ---------- the log ----------
  // the phone model comes from Android (Build.MANUFACTURER / MODEL), not from the person: only odd characters go
  const model = (m) => String(m || "").replace(/[^\p{L}\p{N} .+()_-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 60);
  const pad = (n) => String(n).padStart(2, "0");
  const stamp = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const KINDS = { js: "Error", promise: "Unhandled Rejection", store: "Saving Or Loading", save: "Save Failed", plugin: "Phone Feature", native: "Crash (Android)", stopped: "Closed While Open", warn: "Warning Shown", note: "Note" };

  // opts: { storage: {read(): Promise<string|null>, write(text): Promise}, now(), dict(): string[], env: {} }
  function create(opts = {}) {
    const now = opts.now || (() => Date.now());
    const storage = opts.storage || null;
    let env = { build: "", commit: "", store: "", os: "", android: "", sdk: "", model: "", ...(opts.env || {}) };
    let list = [], loaded = false, cleared = false, dirty = false, timer = null, writing = Promise.resolve(), minute = 0, inMinute = 0, dropped = 0;
    const listeners = [];
    const dict = () => { try { return (opts.dict && opts.dict()) || []; } catch (e) { return []; } };
    const changed = () => { for (const f of listeners) { try { f(); } catch (e) {} } };
    // written only when something changed since the last write (putting the app away doesn't write for nothing)
    function save() {
      if (!storage || !loaded || !dirty) return Promise.resolve();
      clearTimeout(timer); timer = null; dirty = false;
      const text = JSON.stringify({ v: 1, entries: list });
      writing = writing.then(() => storage.write(text)).catch(() => {});
      return writing;
    }
    // nothing is written before the saved log is read (an early note would write over it)
    const later = () => { dirty = true; if (!storage || !loaded) return; clearTimeout(timer); timer = setTimeout(save, 300); };
    function clean(e) {
      if (!e || typeof e !== "object") return null;
      const k = KINDS[e.k] ? e.k : "note";
      return { t: Number(e.t) || 0, k, m: scrub(e.m, dict()), s: e.s ? scrubStack(e.s, dict()) : "", v: String(e.v || "").replace(/[^\w.]/g, "").slice(0, 20), a: String(e.a || "").replace(/[^\d.]/g, "").slice(0, 12), d: model(e.d), n: Math.max(1, Math.min(9999, Number(e.n) || 1)) };
    }
    // kind: one of KINDS; msg: what went wrong; stack: optional. Returns the entry kept (scrubbed), or null.
    // at: {t, v} for an entry from earlier (a crash note: its own time and build)
    function note(kind, msg, stack, at) {
      const t = (at && Number(at.t)) || now();
      // a loop of the same error can't fill the log: 30 a minute at most, repeats in a row counted on one entry
      const m0 = Math.floor(t / 60000);
      if (m0 !== minute) { minute = m0; inMinute = 0; }
      const d = dict();
      const m = scrub(msg, d) || "(No Message)";
      const k = KINDS[kind] ? kind : "note";
      const last = list[list.length - 1];
      if (last && last.k === k && last.m === m && t - last.t < 10 * 60000) { last.n = (last.n || 1) + 1; last.t = t; later(); changed(); return last; }
      if (++inMinute > 30) { dropped++; return null; }
      const e = { t, k, m, s: scrubStack(stack, d), v: at && at.v ? String(at.v).replace(/^\d+\.\d+\./, "").replace(/[^\w.]/g, "").slice(0, 20) : env.build ? `${env.build}` : "", a: env.android || "", d: model(env.model), n: 1 };
      list.push(e);
      if (list.length > MAX) list = list.slice(-MAX);
      later(); changed();
      return e;
    }
    async function load() {
      let saved = [];
      if (storage && !loaded) {
        try {
          const txt = await storage.read();
          const j = txt ? JSON.parse(txt) : null;
          const arr = j && Array.isArray(j.entries) ? j.entries : Array.isArray(j) ? j : [];
          saved = cleared ? [] : arr.map(clean).filter(Boolean);
        } catch (e) { saved = []; }
      }
      // what was noted before the file was read stays, after what the file had (scrubbed again: the lists may have
      // loaded since)
      const early = list.length;
      list = [...saved, ...list.map(clean).filter(Boolean)].slice(-MAX);
      loaded = true;
      if (early) later(); // (only notes made while it was being read need writing)
      changed();
      return list.length;
    }
    // every entry scrubbed again with today's dictionary (after the phone's lists have loaded)
    function rescrub() { list = list.map(clean).filter(Boolean); later(); changed(); }
    // the old 20-entry log (app.js, before this module) kept raw text, which can't be scrubbed reliably (a deleted
    // tank's name isn't in the lists any more): it is removed, not moved in
    function migrate(ls) {
      try { if (ls && ls.getItem(OLD_LS) != null) { ls.removeItem(OLD_LS); return 1; } } catch (e) {}
      return 0;
    }
    async function clear() {
      list = []; dropped = 0; cleared = true;
      changed();
      if (storage) {
        clearTimeout(timer); timer = null;
        const text = JSON.stringify({ v: 1, entries: [] });
        writing = writing.then(() => storage.write(text));
        const w = writing; writing = writing.catch(() => {});
        await w;
      }
    }
    // the report: exactly the text that is sent (scrubbed once more with today's data)
    function report({ what = "", email = "" } = {}) {
      let d; try { d = opts.freshDict ? opts.freshDict() : dict(); } catch (e) { d = dict(); }
      const b = env.build ? `Build ${env.build}${env.commit ? ` (${String(env.commit).slice(0, 7)}${env.store === "play" ? ", Google Play" : env.store === "ios" ? ", iPhone" : ", Test Build"})` : ""}` : "Build Unknown";
      const osName = env.os === "iOS" ? "iOS" : "Android";
      const phone = `${osName} ${env.android || "?"}${env.sdk ? ` (SDK ${env.sdk})` : ""} · ${model(env.model) || "Unknown Phone"}`;
      const lines = ["Siphon Problem Report", ""];
      const w = String(what || "").trim().slice(0, 1000);
      lines.push("What Happened:", w || "(Not Filled In)", "");
      lines.push(`Siphon ${b}`, phone, `Made ${stamp(now())} on this phone`, "");
      const shown = list.map((e, i) => [e, i]).sort((a, b) => b[0].t - a[0].t || b[1] - a[1]).map((x) => x[0]);
      if (!shown.length) lines.push("Problem Log: Empty (nothing has gone wrong that Siphon noticed)");
      else {
        lines.push(`Problem Log (Newest First, ${shown.length} Of The Last ${MAX} Kept${dropped ? `; ${dropped} More Skipped As Too Many At Once` : ""}):`);
        for (const e of shown) {
          const extra = [e.v && e.v !== String(env.build) ? `Build ${e.v}` : "", e.a && e.a !== env.android ? `${osName} ${e.a}` : ""].filter(Boolean).join(" · ");
          lines.push(`${stamp(e.t)} · ${(KINDS[e.k] || "Note").replace("Android", osName)}${e.n > 1 ? ` ×${e.n}` : ""}${extra ? ` · ${extra}` : ""}`);
          lines.push(`  ${scrub(e.m, d)}`);
          if (e.s) for (const l of scrubStack(e.s, d).split("\n")) lines.push(`    ${l}`);
        }
      }
      lines.push("", "Siphon took tank names, notes, livestock and values out of the log above (What Happened is as you wrote it). This report was sent by you, not by the app.");
      if (email) lines.push(`Siphon Support: ${email}`);
      return lines.join("\n");
    }
    return {
      note, load, rescrub, migrate, clear, save, report,
      entries: () => list.slice(),
      count: () => list.length,
      loaded: () => loaded,
      env: (e) => { if (e) env = { ...env, ...e }; return { ...env }; },
      onChange: (f) => { listeners.push(f); },
    };
  }

  // ---------- crash marker (from SiphonCrash.java) and the "alive" marker ----------
  // a crash file's JSON → log entry fields. {t, type, msg, stack, cause, thread, version}
  function crashEntry(j) {
    if (!j || typeof j !== "object") return null;
    const type = String(j.type || "Crash").replace(/[^\w.$]/g, "").slice(0, 120) || "Crash";
    const msg = `${type.split(".").pop()}${j.msg ? `: ${j.msg}` : ""}${j.thread && j.thread !== "main" ? ` (Background Task)` : ""}`;
    const stack = [String(j.stack || ""), j.cause ? `Caused by: ${j.cause}` : ""].filter(Boolean).join("\n");
    return { t: Number(j.t) || 0, msg, stack, version: String(j.version || "") };
  }
  // ls: localStorage-like. Returns true when the last session ended while the page was showing (never hidden).
  function aliveWasLeft(ls) { try { return ls.getItem(LS_ALIVE) === "1"; } catch (e) { return false; } }
  function setAlive(ls, on) { try { if (on) ls.setItem(LS_ALIVE, "1"); else ls.removeItem(LS_ALIVE); } catch (e) {} }

  // ---------- watching the code that can fail ----------
  const errMsg = (e) => (e && (e.message || e.errorMessage)) || (typeof e === "string" ? e : e && e.code) || String(e);
  const cancelled = (e) => /cancel/i.test(`${(e && e.code) || ""} ${errMsg(e)}`) || (e && (e.code === 1 || e.responseCode === 1));
  // Capacitor plugins: every method's failure is noted; the promise the caller gets is the same one (nothing changes for it)
  function watchPlugins(plugins, names, log) {
    const done = [];
    if (!plugins) return done;
    for (const name of names) {
      const p = plugins[name];
      if (!p || p.__siphonWatched) continue;
      const wrapped = new Proxy(p, {
        get(target, prop) {
          if (prop === "__siphonWatched") return true;
          const v = target[prop];
          if (typeof v !== "function" || typeof prop !== "string" || /^(addListener|removeListener|removeAllListeners|then)$/.test(prop)) return typeof v === "function" ? v.bind(target) : v;
          return function (...args) {
            let r;
            try { r = v.apply(target, args); } catch (e) { if (!cancelled(e)) log.note("plugin", `${name}.${prop} failed: ${errMsg(e)}`, e && e.stack); throw e; }
            if (r && typeof r.then === "function") r.then(null, (e) => { if (!cancelled(e)) log.note("plugin", `${name}.${prop} failed: ${errMsg(e)}`); });
            return r;
          };
        },
      });
      try { plugins[name] = wrapped; if (plugins[name] === wrapped) done.push(name); } catch (e) {}
    }
    return done;
  }
  // store.js: a load or save that throws is noted (and still throws); damaged files found at load are noted
  function watchStore(FishStore, log) {
    const S = FishStore && FishStore.Store && FishStore.Store.prototype;
    if (!S || S.__siphonWatched) return false;
    for (const m of ["load", "saveList", "finishPending", "applyOps", "importBackup", "restoreLists", "saveMeta"]) {
      const orig = S[m];
      if (typeof orig !== "function") continue;
      S[m] = function (...args) {
        const r = orig.apply(this, args);
        if (r && typeof r.then === "function") {
          r.then((v) => {
            if (m === "load" && Array.isArray(this.problems)) for (const p of this.problems) log.note("store", `Load: ${p}`);
            return v;
          }, (e) => log.note("store", `Store ${m} failed: ${errMsg(e)}`, e && e.stack));
        }
        return r;
      };
    }
    Object.defineProperty(S, "__siphonWatched", { value: true });
    return true;
  }
  // fishlogic.js: a script that couldn't save ({ok:false, error:"Couldn't save on this phone: …"}) or threw (a bug).
  // A refusal ("Only 3 …") is the person's own input being checked, not a problem.
  function watchLogic(FishLogic, log) {
    if (!FishLogic || typeof FishLogic.runScript !== "function" || FishLogic.runScript.__siphonWatched) return false;
    const orig = FishLogic.runScript;
    const w = async function (store, service, ...rest) {
      let r;
      try { r = await orig.call(this, store, service, ...rest); } catch (e) { log.note("save", `${String(service).replace(/[^\w]/g, "")} threw: ${errMsg(e)}`, e && e.stack); throw e; }
      if (r && r.ok === false && /^Couldn't save|can't run/i.test(String(r.error || ""))) log.note("save", `${String(service).replace(/[^\w]/g, "")}: ${r.error}`);
      return r;
    };
    w.__siphonWatched = true;
    FishLogic.runScript = w;
    return true;
  }
  // uncaught errors and unhandled rejections
  function watchWindow(win, log) {
    if (!win || win.__siphonProblemsWatch) return false;
    win.__siphonProblemsWatch = true;
    win.addEventListener("error", (e) => {
      if (!e || (e.target && e.target !== win && e.target.tagName)) return; // a picture that didn't load isn't a bug
      const where = e.filename ? ` (${String(e.filename).split("/").pop()}:${e.lineno || 0})` : "";
      log.note("js", `${errMsg(e.error || e)}${where}`, e.error && e.error.stack);
    });
    win.addEventListener("unhandledrejection", (e) => {
      const r = e && e.reason;
      if (cancelled(r)) return;
      log.note("promise", errMsg(r) || "A Task Failed", r && r.stack);
    });
    return true;
  }

  // ---------- storage on the phone ----------
  // Capacitor Filesystem (files/problems/…) when there is one, else localStorage
  function phoneStorage(win) {
    const fs = win && win.Capacitor && win.Capacitor.Plugins && win.Capacitor.Plugins.Filesystem;
    const native = !!(win && win.Capacitor && win.Capacitor.isNativePlatform && win.Capacitor.isNativePlatform());
    if (fs && native) {
      return {
        label: "file",
        async read() { try { const r = await fs.readFile({ path: LOG_FILE, directory: "DATA", encoding: "utf8" }); return r && r.data; } catch (e) { return null; } },
        async write(text) { await fs.writeFile({ path: LOG_FILE, directory: "DATA", encoding: "utf8", data: text, recursive: true }); },
        async takeCrash() {
          let txt = null;
          try { const r = await fs.readFile({ path: CRASH_FILE, directory: "DATA", encoding: "utf8" }); txt = r && r.data; } catch (e) { return null; }
          try { await fs.deleteFile({ path: CRASH_FILE, directory: "DATA" }); } catch (e) { try { await fs.writeFile({ path: CRASH_FILE, directory: "DATA", encoding: "utf8", data: "" }); } catch (e2) {} }
          try { return txt ? JSON.parse(txt) : null; } catch (e) { return null; }
        },
      };
    }
    const ls = win && win.localStorage;
    return {
      label: "local",
      async read() { try { return ls.getItem(LS_LOG); } catch (e) { return null; } },
      async write(text) { ls.setItem(LS_LOG, text); },
      async takeCrash() { return null; },
    };
  }

  // ---------- the form (Phone Data → Report A Problem) ----------
  // deps: { doc, log, toast({message, duration, action}), email, share(text, name) → Promise<"shared"|"cancelled">,
  //         emailApp(text, name, subject) → Promise, copy(text) → Promise, onOpen(), onClose() }
  function mountForm(deps) {
    const doc = deps.doc, $ = (id) => doc.getElementById(id), log = deps.log;
    const sheet = $("probsheet");
    if (!sheet) return null;
    let back = null, busy = false, armClear = 0, clearTimer = null;
    const fileName = () => { const d = new Date(); return `siphon-problem-report-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.txt`; };
    const subject = () => { const e = log.env(); return `Siphon Problem Report (${e.build ? `Build ${e.build}` : "Build ?"})`; };
    const text = () => log.report({ what: $("probwhat").value, email: deps.email });
    function preview() {
      const t = text();
      $("probpreview").textContent = t;
      const kb = Math.max(1, Math.round(new Blob([t]).size / 1024));
      $("probsize").textContent = `${log.count() ? `${log.count()} ${log.count() === 1 ? "Problem" : "Problems"} · ` : ""}${kb} KB`;
    }
    function status() {
      const n = log.count(), c = $("probcount");
      if (c) c.textContent = n ? `${n} ${n === 1 ? "Problem" : "Problems"} Logged` : "No Problems Logged";
      const cl = $("probclear");
      if (cl) { cl.disabled = !n; if (!n) { armClear = 0; cl.textContent = "🗑️ Clear Log"; } }
    }
    function open() {
      if (!sheet.classList.contains("hidden")) return;
      back = doc.activeElement;
      $("probemail").classList.toggle("hidden", !deps.email);
      $("probaddr").textContent = deps.email ? `Goes to ${deps.email}, or share it any way you like.` : "Share it any way you like, or copy it.";
      preview();
      sheet.classList.remove("hidden");
      if (deps.onOpen) deps.onOpen();
      try { $("probtitle").focus(); } catch (e) {}
    }
    function close() {
      if (sheet.classList.contains("hidden")) return false;
      sheet.classList.add("hidden");
      if (deps.onClose) deps.onClose();
      try { if (back && back.focus) back.focus(); } catch (e) {}
      back = null;
      return true;
    }
    const once = async (btn, fn) => {
      if (busy) return;
      busy = true; btn.disabled = true;
      try { await fn(); } finally { busy = false; btn.disabled = false; try { if (!sheet.classList.contains("hidden")) btn.focus(); } catch (e) {} }
    };
    $("probwhat").addEventListener("input", preview);
    $("probclose").addEventListener("click", close);
    sheet.addEventListener("click", (e) => { if (e.target === sheet) close(); });
    doc.addEventListener("keydown", (e) => { if (e.key === "Escape" && !sheet.classList.contains("hidden")) close(); });
    $("probemail").addEventListener("click", () => once($("probemail"), async () => {
      try { await deps.emailApp(text(), fileName(), subject()); deps.toast({ message: "✉️ Opening Your Email App: Check It, Then Send" }); }
      catch (e) { deps.toast({ message: `⚠️ Couldn't Open An Email App: Use Share Or Copy Details Instead` }); }
    }));
    $("probshare").addEventListener("click", () => once($("probshare"), async () => {
      try {
        const r = await deps.share(text(), fileName(), subject());
        deps.toast({ message: r === "cancelled" ? "Not Shared: Nothing Was Sent" : "✅ Report Handed To The App You Picked" });
      } catch (e) { deps.toast({ message: `⚠️ Couldn't Open Sharing: Use Copy Details Instead` }); }
    }));
    $("probcopy").addEventListener("click", () => once($("probcopy"), async () => {
      try { await deps.copy(text()); deps.toast({ message: deps.email ? `📋 Report Copied: Paste It Into An Email To ${deps.email}` : "📋 Report Copied" }); }
      catch (e) { deps.toast({ message: "⚠️ Couldn't Copy The Report: Use Share Instead" }); }
    }));
    const ob = $("probopen");
    if (ob) ob.addEventListener("click", open);
    const cl = $("probclear");
    if (cl) cl.addEventListener("click", async () => {
      const n = log.count();
      if (!n) { deps.toast({ message: "✅ The Problem Log Is Already Empty" }); return; }
      if (Date.now() - armClear > 4000) {
        armClear = Date.now();
        cl.textContent = `Tap Again To Clear ${n} ${n === 1 ? "Problem" : "Problems"}`;
        clearTimeout(clearTimer); clearTimer = setTimeout(() => { armClear = 0; status(); cl.textContent = "🗑️ Clear Log"; }, 4000);
        return;
      }
      armClear = 0; clearTimeout(clearTimer);
      try { await log.clear(); deps.toast({ message: "✅ Problem Log Cleared" }); }
      catch (e) { deps.toast({ message: `⚠️ Couldn't Clear The Problem Log: ${errMsg(e)}` }); }
      cl.textContent = "🗑️ Clear Log";
      status();
    });
    log.onChange(() => { status(); if (!sheet.classList.contains("hidden")) preview(); });
    status();
    return { open, close, isOpen: () => !sheet.classList.contains("hidden"), preview: () => $("probpreview").textContent, status };
  }

  // ---------- for other parts of the app (the Play review prompt) ----------
  // the log the app uses (app.js: use(probLog)); crashedSince(ms): any crash, page that died while showing, uncaught
  // error or unhandled rejection noted at or after ms (warnings and notes don't count)
  let active = null;
  const use = (log) => { active = log || null; };
  const CRASH_KINDS = new Set(["native", "stopped", "js", "promise"]);
  function crashedSince(ms) {
    if (!active) return false;
    const since = Number(ms) || 0;
    return active.entries().some((e) => CRASH_KINDS.has(e.k) && e.t >= since);
  }

  return { use, crashedSince, MAX, KINDS, LOG_FILE, CRASH_FILE, LS_LOG, LS_ALIVE, OLD_LS, scrub, scrubStack, dictFrom, create, crashEntry, aliveWasLeft, setAlive, watchPlugins, watchStore, watchLogic, watchWindow, phoneStorage, mountForm, stamp };
});
