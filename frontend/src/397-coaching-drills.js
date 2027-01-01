// ════ The drills on the Coaching page. To change one, change its words here; nothing else needs touching. ════
// skill   bat, bowl, keep or field           fix     what it helps, as named by What to work on (394) and Team nets (403)
// where   home, net, pair                    steps   how to do it           harder  weeks 5–8 of the plan    game  weeks 9–12
// score   [out of, what's counted]           pic     the picture (coPitch)  fast    bowled flat out, so the ECB's limits for 19 and under apply
var CO_DRILLS = [
  { id: 'gate', name: 'Through the gate', skill: 'bowl', aim: 'A steadier line', fix: ['Wides'], where: ['net'], mins: 15, kit: '2 cones', pic: 'gate', fast: true, score: [30, 'balls through the gate'],
    steps: ['Put two cones on a good length, two bats apart, in line with off stump.', 'Bowl 30 balls off your full run-up.', 'A ball between the cones scores one. A wide takes one off.'],
    harder: 'Bring the cones in by the width of a ball, or start each over with your slower ball.', game: 'Add a batter. Keep the cones, and count only the balls he has to play.', team: 'All the bowlers, two nets, no batter' },
  { id: 'line', name: 'Call the line', skill: 'bowl', aim: 'Fewer no-balls', fix: ['No-balls'], where: ['net', 'pair'], mins: 15, kit: 'A partner', pic: 'line', fast: true, score: [24, 'balls behind the line'],
    steps: ['Mark the bowling crease and the popping crease.', 'Your partner stands side-on and calls “good” or “over” as your front foot lands.', 'Bowl 24 balls off your full run-up. Don’t look down: listen for the call.', 'If you’re over more than twice in a row, move your mark back half a foot.'],
    harder: 'Do it at the end of a session, when you’re tired. That’s when the front foot creeps.', game: 'Bowl to a batter, with every no-ball followed by a free hit.', team: 'Bowlers in pairs, one bowling and one calling' },
  { id: 'runup', name: 'Run-up and nothing else', skill: 'bowl', aim: 'Landing in the same place', fix: ['No-balls'], where: ['home'], mins: 10, kit: 'Chalk or tape', score: [10, 'landings within a foot of each other'],
    steps: ['Find a flat, dry stretch as long as your run-up and mark where you start.', 'Run in at match pace and go through your action without a ball.', 'Mark where your front foot lands. Do it ten times.', 'Count how many landed within a foot’s length of each other.'],
    harder: 'Close your eyes for a moment at the top of your run, then go.', game: 'Do two in the outfield before every spell.' },
  { id: 'spot', name: 'One spot, six balls', skill: 'bowl', aim: 'Fewer runs an over', fix: ['Runs an over'], where: ['net'], mins: 15, kit: 'A flat marker', pic: 'spot', fast: true, score: [30, 'balls within a bat’s length of the spot'],
    steps: ['Put a flat marker on a good length, just outside off stump.', 'Bowl five overs at it. A ball that lands within a bat’s length counts.', 'Rest for as long as an over takes between each one, as you would in a game.'],
    harder: 'If one misses, the over starts again.', game: 'Set a field for that spot, with a batter trying to hit you off it.', team: 'Bowlers in fours, one over each in turn' },
  { id: 'top', name: 'Top of off', skill: 'bowl', aim: 'More wickets', fix: ['Taking wickets'], where: ['net'], mins: 15, kit: 'One stump', pic: 'stump', fast: true, score: [30, 'balls that hit, or pass just over'],
    steps: ['Leave one stump standing, where off stump goes.', 'Bowl 30 balls, trying to hit the top of it.', 'Count the ones that hit it or pass just over it.'],
    harder: 'Bowl every third ball from wider on the crease, at the same stump.', game: 'Bowl to a batter with a keeper and a slip, and count the edges and misses too.', team: 'Bowlers in fours, a single stump, six balls each in turn' },
  { id: 'defend', name: 'Defend 30', skill: 'bowl', aim: 'Bowling under pressure', fix: ['Bowling first', 'Defending a score'], where: ['net', 'pair'], mins: 20, kit: 'A batter', fast: true, score: [30, 'runs left when it ended'],
    steps: ['The batter needs 30 from five overs. Say where your fielders are before each over.', 'Agree what each shot is worth as you go. A wide or no-ball is one, and another ball.', 'A wicket takes five off what he’s made.'],
    harder: 'Defend 25 instead.', game: 'Swap: he bowls, and you bat to the same target.', team: 'Bowlers against the middle order' },
  { id: 'stump', name: 'Stump behind you', skill: 'bat', aim: 'Not getting bowled', fix: ['Getting bowled'], where: ['net', 'pair'], mins: 15, kit: 'One stump, tennis balls', pic: 'bat', score: [30, 'balls kept off the stump'],
    steps: ['Take guard with one stump behind you, where middle stump goes.', 'Your partner throws 30 tennis balls underarm from halfway, all at the stump.', 'Defend each one with a straight bat, and nothing between bat and pad.'],
    harder: 'He mixes in balls that miss the stump. Leave those alone.', game: 'Against bowlers, with a wicket costing you your turn.', team: 'In threes: one bats, one feeds, one keeps' },
  { id: 'pad', name: 'Bat past the pad', skill: 'bat', aim: 'Fewer lbws', fix: ['LBW'], where: ['net', 'pair'], mins: 15, kit: 'Tennis balls', score: [24, 'balls hit back straight'],
    steps: ['Your partner feeds full, straight balls underarm from halfway.', 'Step beside the line of the ball, not across it, so the bat can come straight down.', 'Hit each one back past him along the ground.'],
    harder: 'He feeds quicker, and from wider on the crease.', game: 'Against a bowler who wins if he hits your pad in front.', team: 'In pairs, 24 balls each' },
  { id: 'ground', name: 'Keep it down', skill: 'bat', aim: 'Getting caught less', fix: ['Getting caught'], where: ['net', 'pair'], mins: 15, kit: '4 cones', score: [30, 'balls hit along the ground'],
    steps: ['Put cones where cover, mid-off, mid-on and midwicket would stand.', 'Face 30 throwdowns and hit each one along the ground, between the cones.', 'Anything in the air past a cone is out.'],
    harder: 'You may hit one ball an over in the air, but say which before it’s thrown.', game: 'Against bowlers with a real field, five runs off for a catch.', team: 'In threes, 30 throwdowns each' },
  { id: 'calls', name: 'Yes, no, wait', skill: 'bat', aim: 'Fewer run outs', fix: ['Run outs'], where: ['pair'], mins: 15, kit: 'Two bats, a third player', score: [20, 'balls called loud and early'],
    steps: ['Two batters, and someone to roll the ball to different places.', 'Whoever can see it calls “yes”, “no” or “wait” before either of you moves.', 'Run the bat in, and turn so you can see the ball. Do 20, then swap ends.'],
    harder: 'Add a fielder throwing at one stump.', game: 'Bat as a pair for four overs and try to run three singles in each.', team: 'Everyone in fours, 20 balls a pair' },
  { id: 'crease', name: 'Back foot home', skill: 'bat', aim: 'Getting stumped less', fix: ['Getting stumped'], where: ['net', 'pair'], mins: 15, kit: 'Chalk or tape', score: [24, 'balls with your back foot or bat home'],
    steps: ['Draw a bold line where your back foot should stay.', 'Your partner throws slow, looping balls that land in front of you.', 'Play forward to each one, then stop and look: is your foot or bat behind the line?'],
    harder: 'Come down the pitch to one ball in four, and get back before he says “stumped”.', game: 'Against a spinner with a keeper up to the stumps.' },
  { id: 'first15', name: 'First 15 balls', skill: 'bat', aim: 'Getting started', fix: ['Getting started', 'At home', 'Away', 'Early wickets'], where: ['net'], mins: 10, kit: 'A bowler', score: [15, 'balls survived, best go'],
    steps: ['Walk in and take guard, as you would on a Saturday.', 'Face 15 balls. If you’re out, leave the net and start again after someone else’s turn.', 'Score only off the bad ones.'],
    harder: 'Ask for the best bowler, or the newest ball.', game: 'Do it in pads you’ve sat in for 20 minutes, with everyone watching.', team: 'Top order, newest ball. Out means out' },
  { id: 'twenty', name: 'Bat for twenty', skill: 'bat', aim: 'Batting long', fix: ['Batting first', 'Going on to fifty'], where: ['net'], mins: 20, kit: 'A watch', score: [20, 'minutes before you were out'],
    steps: ['Set a timer for 20 minutes. There’s no target: the job is still to be in.', 'Between balls, step away, then switch back on as the bowler turns.', 'If you’re out, write down the minutes and carry on batting.'],
    harder: 'Run a three after every sixth ball.', game: 'Bat the first 20 overs of a practice game without looking at the score.' },
  { id: 'chase', name: 'So many off so many', skill: 'bat', aim: 'Chasing', fix: ['Chasing'], where: ['net', 'pair'], mins: 15, kit: 'A bowler', score: [30, 'runs made'],
    steps: ['You need 30 from five overs. The bowler sets a field and tells you.', 'Agree what each shot is worth. A wicket costs you five.', 'Say what you need before every over.'],
    harder: 'Make it 35, or start five for one.', game: 'With a partner, running every one.' },
  { id: 'sock', name: 'Ball in a sock', skill: 'bat', aim: 'A straight bat', fix: [], where: ['home'], mins: 10, kit: 'A sock, string, a tennis ball', score: [30, 'clean hits in a row'],
    steps: ['Put a tennis ball in a long sock and hang it so it’s just off the floor. Check there’s nothing to break.', 'Tap it back and forward with a straight bat.', 'Count how many you hit cleanly without missing.'],
    harder: 'Top hand only.', game: 'Do 30 before you leave home on a Saturday.' },
  { id: 'wall', name: 'Low and soft', skill: 'keep', aim: 'Soft hands', fix: [], where: ['home'], mins: 10, kit: 'A wall, a tennis ball', score: [30, 'catches in a row'],
    steps: ['Stand three big steps from a wall and get low, on the balls of your feet.', 'Throw the ball underarm at the wall and take it with both hands, fingers down.', 'Stay down between catches. Count how many you take in a row.'],
    harder: 'Stand closer, or use a smaller ball.', game: 'Do it in your gloves and pads.' },
  { id: 'upto', name: 'Up to the stumps', skill: 'keep', aim: 'Taking it past the bat', fix: [], where: ['net', 'pair'], mins: 15, kit: 'Stumps, a batter, a helmet', score: [24, 'clean takes'],
    steps: ['Wear a helmet. Stand up to the stumps with a batter in front of you.', 'Your partner bowls or throws slow balls. The batter plays and misses on purpose.', 'Come up with the bounce, take it, and touch the bails.'],
    harder: 'The batter hits one in four without telling you.', game: 'Keep to a real spinner for a whole net.' },
  { id: 'high', name: 'High ones', skill: 'field', aim: 'Catches in the deep', fix: [], where: ['pair'], mins: 10, kit: 'A bat and a ball', score: [20, 'catches held'],
    steps: ['Your partner hits or throws the ball high, 20 times.', 'Move first, then get still under it. Call “mine” every time.', 'Take it at eye level with both hands.'],
    harder: 'Start each one facing the other way.', game: 'Two of you under each one, and only one call.', team: 'Everyone, in two groups' },
  { id: 'onestump', name: 'One stump', skill: 'field', aim: 'Direct hits', fix: [], where: ['pair'], mins: 10, kit: 'One stump', score: [10, 'direct hits'],
    steps: ['Stand 15 steps from one stump, with your partner behind it.', 'He rolls the ball to one side of you. Pick it up and throw in one movement.', 'Have ten goes, then swap.'],
    harder: 'Only see half of the stump: move round to the side.', game: 'With a batter running. Beat him to it.' },
  { id: 'quick', name: 'Quick hands', skill: 'field', aim: 'Close catching', fix: [], where: ['pair', 'home'], mins: 10, kit: 'A tennis ball', score: [30, 'catches in a row'],
    steps: ['Stand four steps apart, knees bent, hands out in front.', 'Throw it quickly at each other, low and to either side.', 'Count how many you hold between you without a drop.'],
    harder: 'Take a step closer every ten.', game: 'Off the edge of a bat, with a tennis ball.', team: 'In pairs, tennis balls' }
];
var CO_SKILL = { bowl: 'Bowling', bat: 'Batting', keep: 'Keeping', field: 'Fielding' }, CO_WHERE = { home: 'At home', net: 'In a net', pair: 'In a pair' };
// the ECB's fast bowling limits: [age, overs in a spell, overs in a day]. Recreational Cricket Safety Regulations, December 2025, 5.2.1: check it each season
var CO_LIMITS = [['11 and under', 4, 8], ['12 and 13', 5, 10], ['14 and 15', 5, 12], ['16 and 17', 6, 15], ['18 and 19', 7, 18]];
var CO_LIMITS_URL = 'https://resources.ecb.co.uk/ecb/document/2025/12/16/79efc12c-b0a0-4aeb-9774-347c138e00c0/Recreational-Cricket-Safety-Regulations-Dec-2025-Update.pdf';
// what to do about each pointer on the day of a game
var CO_DAY = { 'No-balls': 'Check your run-up in the warm-up', 'Wides': 'Bowl six at one spot before you start', 'Runs an over': 'Pick one length and stay on it', 'Taking wickets': 'Bowl at the stumps', 'Bowling first': 'Bowl your first over as if you’re defending a score', 'Defending a score': 'Work out what you can afford each over',
  'Batting first': 'If we bat first, bat for time before runs', 'Chasing': 'If we chase, say the target out loud every over', 'At home': 'Give yourself ten balls to get used to it', 'Away': 'Look at the pitch before you bat', 'Getting bowled': 'Play the straight ones with a straight bat', 'LBW': 'Step beside the ball, not across it', 'Getting caught': 'Keep it on the ground early on', 'Run outs': 'Call every ball', 'Getting stumped': 'Keep your back foot home', 'Getting started': 'Get through your first 15 balls', 'Going on to fifty': 'Start again when you reach 20' };
function coDrill(id) { return CO_DRILLS.filter(function(d) { return d.id === id; })[0]; }
function coFor(title) { return CO_DRILLS.filter(function(d) { return d.fix.indexOf(title) !== -1; }); }
