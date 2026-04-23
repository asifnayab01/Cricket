import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.join(__dirname, "db.json");

// Helper to load/save state
function loadState() {
  if (fs.existsSync(DB_PATH)) {
    try {
      const state = JSON.parse(fs.readFileSync(DB_PATH, "utf-8"));
      // Migration for new match fields
      if (state.currentMatch && !state.currentMatch.outPlayerIds) {
        state.currentMatch.outPlayerIds = [];
      }
      return state;
    } catch (e) {
      console.error("Error loading DB", e);
    }
  }
  return {
    teams: [] as any[],
    players: [] as any[],
    fixtures: [] as any[],
    matches: [] as any[],
    currentMatch: null as any,
    matchHistory: [] as any[],
  };
}

function saveState(state: any) {
  fs.writeFileSync(DB_PATH, JSON.stringify(state, null, 2));
}

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: { origin: "*" },
  });

  const PORT = 3000;
  app.use(express.json());

  let state = loadState();

  // SEED TOURNAMENT DATA if empty or on reset request
  const seedTournament = () => {
    const teams = [
      { id: "t1", name: "Spin Kings", group: "A", points: 0, played: 0, won: 0, lost: 0, nrr: 0 },
      { id: "t2", name: "Yorker Masters", group: "A", points: 0, played: 0, won: 0, lost: 0, nrr: 0 },
      { id: "t3", name: "Guggly Gurus", group: "A", points: 0, played: 0, won: 0, lost: 0, nrr: 0 },
      { id: "t4", name: "Slog Sweepers", group: "B", points: 0, played: 0, won: 0, lost: 0, nrr: 0 },
      { id: "t5", name: "Bounce Brigade", group: "B", points: 0, played: 0, won: 0, lost: 0, nrr: 0 },
      { id: "t6", name: "Swing Setters", group: "B", points: 0, played: 0, won: 0, lost: 0, nrr: 0 },
    ];

    const fixtures = [
      { id: "f1", team1Id: "t1", team2Id: "t2", date: "24th April 2026 Friday", time: "19:30", ground: "THE PITCH", group: "Group A", status: "pending" },
      { id: "f2", team1Id: "t4", team2Id: "t5", date: "24th April 2026 Friday", time: "21:15", ground: "THE PITCH", group: "Group B", status: "pending" },
      { id: "f3", team1Id: "t2", team2Id: "t3", date: "25th April 2026 Saturday", time: "19:30", ground: "THE PITCH", group: "Group A", status: "pending" },
      { id: "f4", team1Id: "t5", team2Id: "t6", date: "25th April 2026 Saturday", time: "21:15", ground: "THE PITCH", group: "Group B", status: "pending" },
      { id: "f5", team1Id: "t1", team2Id: "t3", date: "26th April 2026 Sunday", time: "19:30", ground: "THE PITCH", group: "Group A", status: "pending" },
      { id: "f6", team1Id: "t4", team2Id: "t6", date: "26th April 2026 Sunday", time: "21:15", ground: "THE PITCH", group: "Group B", status: "pending" },
      // Super Round
      { id: "f7", team1Id: "A1", team2Id: "B2", date: "30th April 2026 Thursday", time: "19:30", ground: "THE PITCH", group: "Super Round", status: "pending" },
      { id: "f8", team1Id: "A2", team2Id: "B3", date: "30th April 2026 Thursday", time: "21:15", ground: "THE PITCH", group: "Super Round", status: "pending" },
      { id: "f9", team1Id: "A3", team2Id: "B1", date: "30th April 2026 Thursday", time: "22:40", ground: "THE PITCH", group: "Super Round", status: "pending" },
      { id: "f10", team1Id: "A2", team2Id: "B1", date: "1st May 2026 Friday", time: "19:30", ground: "THE PITCH", group: "Super Round", status: "pending" },
      { id: "f11", team1Id: "A1", team2Id: "B3", date: "1st May 2026 Friday", time: "21:15", ground: "THE PITCH", group: "Super Round", status: "pending" },
      { id: "f12", team1Id: "A3", team2Id: "B2", date: "1st May 2026 Friday", time: "22:40", ground: "THE PITCH", group: "Super Round", status: "pending" },
      // Playoffs
      { id: "q1", team1Id: "Top 1", team2Id: "Top 2", date: "2 May 2026 Saturday", time: "19:30", ground: "THE PITCH", group: "Playoffs", status: "pending" },
      { id: "e1", team1Id: "Rank 3", team2Id: "Rank 4", date: "2 May 2026 Saturday", time: "21:15", ground: "THE PITCH", group: "Playoffs", status: "pending" },
      { id: "fin", team1Id: "Q1 Winner", team2Id: "E2 Winner", date: "3rd May 2026 Sunday", time: "19:30", ground: "THE PITCH", group: "Final", status: "pending" },
    ];

    state.teams = teams;
    state.fixtures = fixtures;
    saveState(state);
    io.emit("stateUpdate", state);
  };

  app.post("/api/tournament/reset", (req, res) => {
    seedTournament();
    res.json({ success: true });
  });

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", mode: process.env.NODE_ENV });
  });

  app.get("/api/state", (req, res) => {
    res.json(state);
  });

  app.post("/api/teams", (req, res) => {
    const { name } = req.body;
    const newTeam = { id: Date.now().toString(), name, points: 0, played: 0, won: 0, lost: 0, nrr: 0, group: 'A' };
    state.teams.push(newTeam);
    saveState(state);
    io.emit("stateUpdate", state);
    res.json(newTeam);
  });

  app.put("/api/teams/:id", (req, res) => {
    const { name, group } = req.body;
    const team = state.teams.find((t: any) => t.id === req.params.id);
    if (!team) return res.status(404).json({ error: "Team not found" });
    team.name = name || team.name;
    team.group = group || team.group;
    saveState(state);
    io.emit("stateUpdate", state);
    res.json(team);
  });

  app.delete("/api/teams/:id", (req, res) => {
    state.teams = state.teams.filter((t: any) => t.id !== req.params.id);
    state.players = state.players.filter((p: any) => p.teamId !== req.params.id);
    saveState(state);
    io.emit("stateUpdate", state);
    res.json({ success: true });
  });

  app.post("/api/players", (req, res) => {
    const { name, teamId, photoUrl } = req.body;
    const newPlayer = { 
      id: Date.now().toString(), 
      name, 
      teamId, 
      photoUrl,
      innings: 0, runs: 0, ballsFaced: 0, fours: 0, sixes: 0,
      overs: 0, runsConceded: 0, wickets: 0, maidens: 0,
      catches: 0, stumpings: 0
    };
    state.players.push(newPlayer);
    saveState(state);
    io.emit("stateUpdate", state);
    res.json(newPlayer);
  });

  app.put("/api/players/:id", (req, res) => {
    const { name, teamId, photoUrl } = req.body;
    const player = state.players.find((p: any) => p.id === req.params.id);
    if (!player) return res.status(404).json({ error: "Player not found" });
    player.name = name || player.name;
    player.teamId = teamId || player.teamId;
    player.photoUrl = photoUrl !== undefined ? photoUrl : player.photoUrl;
    saveState(state);
    io.emit("stateUpdate", state);
    res.json(player);
  });

  app.delete("/api/players/:id", (req, res) => {
    state.players = state.players.filter((p: any) => p.id !== req.params.id);
    saveState(state);
    io.emit("stateUpdate", state);
    res.json({ success: true });
  });

  // Serve the Photos directory
  app.use("/Photos", express.static(path.join(process.cwd(), "Photos")));

  app.post("/api/fixtures", (req, res) => {
    const { team1Id, team2Id, date, time, ground, group } = req.body;
    const newFixture = { 
      id: Date.now().toString(), 
      team1Id, 
      team2Id, 
      date, 
      time, 
      ground, 
      group,
      status: 'pending' 
    };
    state.fixtures.push(newFixture);
    saveState(state);
    io.emit("stateUpdate", state);
    res.json(newFixture);
  });

  app.post("/api/match/start", (req, res) => {
    const { team1Id, team2Id, overs, battingTeamId, fixtureId } = req.body;
    state.currentMatch = {
      id: Date.now().toString(),
      team1Id,
      team2Id,
      overs: overs || 10,
      tossWinnerId: team1Id,
      decision: 'bat',
      innings: 1,
      status: 'live',
      score: { runs: 0, wickets: 0, balls: 0, extras: 0, wides: 0, noballs: 0, byes: 0, legbyes: 0 },
      battingTeamId: battingTeamId || team1Id,
      isFreeHit: false,
      outPlayerIds: [],
      events: [],
      fixtureId
    };

    if (fixtureId) {
      const fx = state.fixtures.find((f: any) => f.id === fixtureId);
      if (fx) fx.status = 'live';
    }

    saveState(state);
    io.emit("stateUpdate", state);
    res.json(state.currentMatch);
  });

  app.post("/api/match/personnel", (req, res) => {
    if (!state.currentMatch) return res.status(400).json({ error: "No active match" });
    const { strikerId, nonStrikerId, bowlerId, status } = req.body;
    
    if (strikerId !== undefined) state.currentMatch.strikerId = strikerId;
    if (nonStrikerId !== undefined) state.currentMatch.nonStrikerId = nonStrikerId;
    if (bowlerId !== undefined) state.currentMatch.bowlerId = bowlerId;
    if (status !== undefined) state.currentMatch.status = status;
    
    saveState(state);
    io.emit("stateUpdate", state);
    res.json(state.currentMatch);
  });

  app.post("/api/match/update", (req, res) => {
    const event = req.body;
    if (!state.currentMatch) return res.status(400).json({ error: "No active match" });

    const match = state.currentMatch;
    match.events.push(event);
    
    // Auto-rotation helper
    const swapStrikers = () => {
      const temp = match.strikerId;
      match.strikerId = match.nonStrikerId;
      match.nonStrikerId = temp;
    };

    if (event.type === 'run') {
      let swapNeeded = event.value % 2 !== 0;
      
      if (event.ballType === 'legal') {
        match.score.runs += event.value;
        match.score.balls += 1;
        match.isFreeHit = false;
      } else if (event.ballType === 'noball') {
        const batterRuns = event.value;
        const penalty = 1;
        match.score.runs += (batterRuns + penalty);
        match.score.noballs += 1;
        match.score.extras += penalty;
        match.isFreeHit = true;
      } else if (event.ballType === 'wide') {
        const additionalRuns = event.value;
        const penalty = 1;
        match.score.runs += (additionalRuns + penalty);
        match.score.wides += 1;
        match.score.extras += (additionalRuns + penalty);
        // Odd wide runs also cause rotation in some rules, but typically we follow batsman rotation
        swapNeeded = event.value % 2 !== 0;
      } else if (event.ballType === 'bye' || event.ballType === 'legbye') {
        match.score.runs += event.value;
        if (event.ballType === 'bye') match.score.byes += event.value;
        else match.score.legbyes += event.value;
        match.score.extras += event.value;
        match.score.balls += 1;
        match.isFreeHit = false;
        swapNeeded = event.value % 2 !== 0;
      }

      if (swapNeeded) swapStrikers();

      // Over completion logic
      if (match.score.balls > 0 && match.score.balls % 6 === 0 && event.ballType !== 'wide' && event.ballType !== 'noball') {
        swapStrikers(); // Strike change after over
      }

      // Update Player Stats ... (rest of logic)

      // Update Player Stats
      if (event.strikerId && (event.ballType === 'legal' || event.ballType === 'noball')) {
        const player = state.players.find((p: any) => p.id === event.strikerId);
        if (player) {
          player.runs += event.value;
          if (event.ballType === 'legal') player.ballsFaced += 1;
          if (event.value === 4) player.fours += 1;
          if (event.value === 6) player.sixes += 1;
        }
      }
      
      if (event.bowlerId && (event.ballType === 'legal' || event.ballType === 'wide' || event.ballType === 'noball')) {
        const bowler = state.players.find((p: any) => p.id === event.bowlerId);
        if (bowler) {
           let runsToConcede = event.value;
           if (event.ballType === 'wide' || event.ballType === 'noball') runsToConcede += 1;
           bowler.runsConceded += runsToConcede;
           if (event.ballType === 'legal') {
             bowler.overs = Number((bowler.overs + 0.1).toFixed(1));
             if (bowler.overs % 1 >= 0.6) {
               bowler.overs = Math.floor(bowler.overs) + 1;
               match.lastBowlerId = match.bowlerId;
               match.bowlerId = undefined;
             }
           }
        }
      }

    } else if (event.type === 'wicket') {
      if (!match.isFreeHit || event.wicketType === 'runout') {
        match.score.wickets += 1;
        if (event.strikerId) {
          match.outPlayerIds.push(event.strikerId);
          match.strikerId = undefined;
        }
      }
      match.score.balls += 1;
      match.isFreeHit = false;

      if (match.score.balls % 6 === 0) {
        match.lastBowlerId = match.bowlerId;
        match.bowlerId = undefined;
      }

      if (event.bowlerId && event.wicketType !== 'runout') {
        const bowler = state.players.find((p: any) => p.id === event.bowlerId);
        if (bowler) {
          bowler.wickets += 1;
          bowler.overs = Number((bowler.overs + 0.1).toFixed(1));
          if (bowler.overs % 1 >= 0.6) {
            bowler.overs = Math.floor(bowler.overs) + 1;
            match.lastBowlerId = match.bowlerId;
            match.bowlerId = undefined;
          }
        }
      }
    }

    // Automatic Innings/Match End Check
    const totalBallsAllowed = match.overs * 6;
    const isAllOut = match.score.wickets >= 10;
    const isOversCompleted = match.score.balls >= totalBallsAllowed;

    if (isAllOut || isOversCompleted) {
      if (match.innings === 1) {
        match.status = 'innings-break';
      } else {
        match.status = 'finished';
      }
    }

    saveState(state);
    io.emit("matchUpdate", match);
    io.emit("stateUpdate", state);
    res.json(match);
  });

  app.post("/api/match/end-innings", (req, res) => {
    if (!state.currentMatch) return res.status(400).json({ error: "No active match" });
    const match = state.currentMatch;
    
    // Save 1st Innings Score
    match.innings1Score = { ...match.score, teamId: match.battingTeamId };
    
    // Switch for 2nd Innings
    match.innings = 2;
    match.status = 'live';
    match.battingTeamId = match.battingTeamId === match.team1Id ? match.team2Id : match.team1Id;
    match.score = { runs: 0, wickets: 0, balls: 0, extras: 0, wides: 0, noballs: 0, byes: 0, legbyes: 0 };
    match.strikerId = undefined;
    match.nonStrikerId = undefined;
    match.bowlerId = undefined;
    match.lastBowlerId = undefined;
    match.outPlayerIds = [];
    
    saveState(state);
    io.emit("stateUpdate", state);
    res.json(match);
  });

  app.post("/api/match/finish", (req, res) => {
    if (!state.currentMatch) return res.status(400).json({ error: "No active match" });
    const match = state.currentMatch;

    let winnerId: string | undefined = undefined;
    if (match.innings === 2) {
      if (match.score.runs > (match.innings1Score?.runs || 0)) {
        winnerId = match.battingTeamId;
      } else if (match.score.runs < (match.innings1Score?.runs || 0)) {
        winnerId = match.innings1Score?.teamId;
      }
    }

    const history: any = {
      matchId: match.id,
      team1Id: match.team1Id,
      team2Id: match.team2Id,
      overs: match.overs,
      innings1: match.innings1Score || { ...match.score, teamId: match.battingTeamId },
      innings2: match.innings === 2 ? { ...match.score, teamId: match.battingTeamId } : undefined,
      winnerId,
      date: new Date().toISOString()
    };

    if (!state.matchHistory) state.matchHistory = [];
    state.matchHistory.push(history);

    // Update Points Table
    const t1 = state.teams.find((t: any) => t.id === match.team1Id);
    const t2 = state.teams.find((t: any) => t.id === match.team2Id);
    if (t1 && t2) {
      t1.played += 1;
      t2.played += 1;
      if (winnerId) {
        if (winnerId === t1.id) {
          t1.won += 1;
          t1.points += 2;
          t2.lost += 1;
        } else {
          t2.won += 1;
          t2.points += 2;
          t1.lost += 1;
        }
      } else {
        // TIE
        t1.points += 1;
        t2.points += 1;
      }
    }

    // Update Fixture Status
    if (match.fixtureId) {
       const fx = state.fixtures.find((f: any) => f.id === match.fixtureId);
       if (fx) {
         fx.status = 'played';
         fx.result = winnerId ? `${state.teams.find((t:any)=>t.id===winnerId)?.name} Won` : 'Match Tied';
       }
    }

    state.currentMatch = null;

    saveState(state);
    io.emit("stateUpdate", state);
    res.json({ success: true, history });
  });

  app.post("/api/match/end", (req, res) => {
    state.currentMatch = null;
    saveState(state);
    io.emit("matchUpdate", null);
    res.json({ success: true });
  });

  // Vite middleware for development
  const isProduction = process.env.NODE_ENV === "production" || fs.existsSync(path.join(process.cwd(), "dist/index.html"));
  const distPath = path.join(process.cwd(), "dist");

  console.log(`Server starting in ${isProduction ? 'production' : 'development'} mode`);

  if (!isProduction) {
    console.log("Using Vite middleware");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log(`Serving static files from: ${distPath}`);
    app.use(express.static(distPath));
    
    // Explicitly handle all non-API routes for SPA
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api")) {
        return next();
      }
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  io.on("connection", (socket) => {
    socket.emit("stateUpdate", state);
    if (state.currentMatch) socket.emit("matchUpdate", state.currentMatch);
  });

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

