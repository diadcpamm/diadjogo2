/**
 * Puzzle Hub - Controlador Central + 5 Jogos de Lógica Completos
 * (Sudoku, Jogo da Memória, Campo Minado, 2048 e Luzes Apagadas)
 */

class PuzzleHub {
  constructor() {
    this.currentGame = 'sudoku';
    this.difficulty = 'medium';
    this.timerInterval = null;
    this.secondsElapsed = 0;

    this.initNavigation();
    this.initSudoku();
    this.initMemory();
    this.initMinesweeper();
    this.init2048();
    this.initLightsOut();

    this.switchGame('sudoku');
  }

  /* =========================================================================
     NAVEGAÇÃO, CRONÔMETRO E RECORDES
     ========================================================================= */

  initNavigation() {
    const tabBtns = document.querySelectorAll('.tab-btn');
    tabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        tabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.switchGame(btn.dataset.game);
      });
    });

    const diffSelect = document.getElementById('difficulty-select');
    diffSelect.addEventListener('change', (e) => {
      this.difficulty = e.target.value;
      this.startCurrentGame();
    });

    document.getElementById('btn-restart').addEventListener('click', () => {
      this.startCurrentGame();
    });

    document.getElementById('modal-next-btn').addEventListener('click', () => {
      document.getElementById('result-modal').classList.add('hidden');
      this.startCurrentGame();
    });
  }

  switchGame(gameId) {
    this.currentGame = gameId;
    document.querySelectorAll('.game-view').forEach(v => v.classList.remove('active'));
    document.getElementById(`view-${gameId}`).classList.add('active');

    // Oculta seletor de dificuldade apenas no 2048
    const diffBox = document.getElementById('difficulty-box');
    diffBox.classList.toggle('hidden', gameId === 'game2048');

    this.startCurrentGame();
  }

  startCurrentGame() {
    this.stopTimer();
    this.secondsElapsed = 0;
    document.getElementById('result-modal').classList.add('hidden');

    switch (this.currentGame) {
      case 'sudoku':      this.startSudoku(); break;
      case 'memory':      this.startMemory(); break;
      case 'minesweeper': this.startMinesweeper(); break;
      case 'game2048':    this.start2048(); break;
      case 'lightsout':   this.startLightsOut(); break;
    }
  }

  startTimer(onTick) {
    this.stopTimer();
    this.secondsElapsed = 0;
    this.timerInterval = setInterval(() => {
      this.secondsElapsed++;
      if (onTick) onTick(this.formatTime(this.secondsElapsed));
    }, 1000);
  }

  stopTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  formatTime(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  setStats(labels, values) {
    for (let i = 0; i < 3; i++) {
      document.getElementById(`stat${i + 1}-label`).textContent = labels[i];
      document.getElementById(`stat${i + 1}-value`).textContent = values[i];
    }
  }

  updateStatValue(index, val) {
    document.getElementById(`stat${index}-value`).textContent = val;
  }

  getBestRecord(key) {
    return localStorage.getItem(`puzzlehub_${key}`) || '--';
  }

  saveBestTime(key, seconds) {
    const prev = localStorage.getItem(`puzzlehub_${key}_sec`);
    if (!prev || seconds < parseInt(prev, 10)) {
      localStorage.setItem(`puzzlehub_${key}_sec`, String(seconds));
      localStorage.setItem(`puzzlehub_${key}`, this.formatTime(seconds));
      return true;
    }
    return false;
  }

  showModal(emoji, title, desc) {
    this.stopTimer();
    document.getElementById('modal-emoji').textContent = emoji;
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-desc').textContent = desc;
    document.getElementById('result-modal').classList.remove('hidden');
  }

  /* =========================================================================
     1. SUDOKU (Gerador Procedural + Notas + Dicas)
     ========================================================================= */

  initSudoku() {
    this.sudokuSolution = [];
    this.sudokuBoard = [];
    this.sudokuGiven = [];
    this.sudokuNotes = [];
    this.sudokuSelected = null;
    this.sudokuNotesMode = false;
    this.sudokuMistakes = 0;
    this.sudokuOver = false;

    const notesBtn = document.getElementById('sudoku-notes-btn');
    notesBtn.addEventListener('click', () => {
      this.sudokuNotesMode = !this.sudokuNotesMode;
      notesBtn.textContent = `✏️ Notas: ${this.sudokuNotesMode ? 'ON' : 'OFF'}`;
      notesBtn.classList.toggle('active-toggle', this.sudokuNotesMode);
    });

    document.getElementById('sudoku-erase-btn').addEventListener('click', () => {
      this.inputSudokuNumber(0);
    });

    document.getElementById('sudoku-hint-btn').addEventListener('click', () => {
      if (this.sudokuOver || !this.sudokuSelected) return;
      const { r, c } = this.sudokuSelected;
      if (this.sudokuGiven[r][c]) return;
      this.sudokuBoard[r][c] = this.sudokuSolution[r][c];
      this.sudokuNotes[r][c].clear();
      this.renderSudoku();
      this.checkSudokuWin();
    });

    document.querySelectorAll('#sudoku-numpad .num-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.inputSudokuNumber(parseInt(btn.dataset.num, 10));
      });
    });

    document.addEventListener('keydown', (e) => {
      if (this.currentGame !== 'sudoku' || this.sudokuOver) return;
      if (e.key >= '1' && e.key <= '9') {
        this.inputSudokuNumber(parseInt(e.key, 10));
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        this.inputSudokuNumber(0);
      } else if (this.sudokuSelected && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        let { r, c } = this.sudokuSelected;
        if (e.key === 'ArrowUp') r = (r + 8) % 9;
        if (e.key === 'ArrowDown') r = (r + 1) % 9;
        if (e.key === 'ArrowLeft') c = (c + 8) % 9;
        if (e.key === 'ArrowRight') c = (c + 1) % 9;
        this.sudokuSelected = { r, c };
        this.renderSudoku();
      }
    });
  }

  generateFullSudoku() {
    const grid = Array.from({ length: 9 }, () => Array(9).fill(0));
    const isValid = (r, c, num) => {
      for (let i = 0; i < 9; i++) {
        if (grid[r][i] === num || grid[i][c] === num) return false;
      }
      const br = Math.floor(r / 3) * 3, bc = Math.floor(c / 3) * 3;
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          if (grid[br + i][bc + j] === num) return false;
        }
      }
      return true;
    };

    const solve = (pos = 0) => {
      if (pos === 81) return true;
      const r = Math.floor(pos / 9), c = pos % 9;
      const nums = [1, 2, 3, 4, 5, 6, 7, 8, 9].sort(() => Math.random() - 0.5);
      for (const n of nums) {
        if (isValid(r, c, n)) {
          grid[r][c] = n;
          if (solve(pos + 1)) return true;
          grid[r][c] = 0;
        }
      }
      return false;
    };

    solve();
    return grid;
  }

  startSudoku() {
    this.sudokuSolution = this.generateFullSudoku();
    this.sudokuBoard = this.sudokuSolution.map(row => [...row]);
    this.sudokuGiven = Array.from({ length: 9 }, () => Array(9).fill(true));
    this.sudokuNotes = Array.from({ length: 9 }, () =>
      Array.from({ length: 9 }, () => new Set())
    );
    this.sudokuSelected = { r: 4, c: 4 };
    this.sudokuMistakes = 0;
    this.sudokuOver = false;

    const removeCount = this.difficulty === 'easy' ? 32 : this.difficulty === 'medium' ? 44 : 53;
    let removed = 0;
    while (removed < removeCount) {
      const r = Math.floor(Math.random() * 9);
      const c = Math.floor(Math.random() * 9);
      if (this.sudokuBoard[r][c] !== 0) {
        this.sudokuBoard[r][c] = 0;
        this.sudokuGiven[r][c] = false;
        removed++;
      }
    }

    const best = this.getBestRecord(`sudoku_${this.difficulty}`);
    this.setStats(['Tempo', 'Erros', 'Recorde'], ['00:00', '0/3', best]);
    this.startTimer((t) => this.updateStatValue(1, t));
    this.renderSudoku();
  }

  inputSudokuNumber(num) {
    if (this.sudokuOver || !this.sudokuSelected) return;
    const { r, c } = this.sudokuSelected;
    if (this.sudokuGiven[r][c]) return;

    if (num === 0) {
      this.sudokuBoard[r][c] = 0;
      this.sudokuNotes[r][c].clear();
      this.renderSudoku();
      return;
    }

    if (this.sudokuNotesMode) {
      this.sudokuBoard[r][c] = 0;
      if (this.sudokuNotes[r][c].has(num)) this.sudokuNotes[r][c].delete(num);
      else this.sudokuNotes[r][c].add(num);
      this.renderSudoku();
      return;
    }

    this.sudokuBoard[r][c] = num;
    this.sudokuNotes[r][c].clear();

    if (num !== this.sudokuSolution[r][c]) {
      this.sudokuMistakes++;
      this.updateStatValue(2, `${this.sudokuMistakes}/3`);
      if (this.sudokuMistakes >= 3) {
        this.sudokuOver = true;
        this.renderSudoku();
        this.showModal('💥', 'Fim de Jogo!', 'Você atingiu o limite de 3 erros no Sudoku.');
        return;
      }
    } else {
      // Limpa notas iguais na mesma linha, coluna e bloco 3x3
      for (let i = 0; i < 9; i++) {
        this.sudokuNotes[r][i].delete(num);
        this.sudokuNotes[i][c].delete(num);
      }
      const br = Math.floor(r / 3) * 3, bc = Math.floor(c / 3) * 3;
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          this.sudokuNotes[br + i][bc + j].delete(num);
        }
      }
    }

    this.renderSudoku();
    this.checkSudokuWin();
  }

  checkSudokuWin() {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (this.sudokuBoard[r][c] !== this.sudokuSolution[r][c]) return;
      }
    }
    this.sudokuOver = true;
    const isRecord = this.saveBestTime(`sudoku_${this.difficulty}`, this.secondsElapsed);
    this.showModal(
      '🏆',
      'Sudoku Completo!',
      `Tempo: ${this.formatTime(this.secondsElapsed)}${isRecord ? ' (Novo Recorde!)' : ''}`
    );
  }

  renderSudoku() {
    const boardEl = document.getElementById('sudoku-board');
    boardEl.innerHTML = '';

    const sel = this.sudokuSelected;
    const selVal = sel ? this.sudokuBoard[sel.r][sel.c] : 0;

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = document.createElement('div');
        cell.className = 'sudoku-cell';
        cell.dataset.row = r;
        cell.dataset.col = c;

        const val = this.sudokuBoard[r][c];
        const isGiven = this.sudokuGiven[r][c];
        cell.classList.add(isGiven ? 'given' : 'user-val');

        if (sel) {
          const sameBox = Math.floor(r / 3) === Math.floor(sel.r / 3) &&
                          Math.floor(c / 3) === Math.floor(sel.c / 3);
          if (r === sel.r || c === sel.c || sameBox) {
            cell.classList.add('peer-highlight');
          }
          if (val !== 0 && val === selVal) {
            cell.classList.add('same-num');
          }
          if (r === sel.r && c === sel.c) {
            cell.classList.add('selected');
          }
        }

        if (val !== 0 && !isGiven && val !== this.sudokuSolution[r][c]) {
          cell.classList.add('conflict');
        }

        if (val !== 0) {
          cell.textContent = val;
        } else if (this.sudokuNotes[r][c].size > 0) {
          const notesGrid = document.createElement('div');
          notesGrid.className = 'notes-grid';
          for (let n = 1; n <= 9; n++) {
            const span = document.createElement('span');
            span.className = 'note-digit';
            span.textContent = this.sudokuNotes[r][c].has(n) ? n : '';
            notesGrid.appendChild(span);
          }
          cell.appendChild(notesGrid);
        }

        cell.addEventListener('click', () => {
          this.sudokuSelected = { r, c };
          this.renderSudoku();
        });

        boardEl.appendChild(cell);
      }
    }
  }

  /* =========================================================================
     2. JOGO DA MEMÓRIA (Cartas 3D)
     ========================================================================= */

  initMemory() {
    this.memEmojis = [
      '🚀', '🦊', '💎', '🎸', '🌋', '🍕', '🐙', '⚡', '🎯',
      '🐉', '🌵', '🎲', '🛸', '🍩', '🦋', '🏆', '🎭', '🌈'
    ];
  }

  startMemory() {
    const boardEl = document.getElementById('memory-board');
    boardEl.innerHTML = '';

    const config = this.difficulty === 'easy'
      ? { cols: 4, pairs: 8 }
      : this.difficulty === 'medium'
      ? { cols: 6, pairs: 12 }
      : { cols: 6, pairs: 18 };

    boardEl.style.gridTemplateColumns = `repeat(${config.cols}, 1fr)`;

    const chosen = this.memEmojis.slice(0, config.pairs);
    const deck = [...chosen, ...chosen].sort(() => Math.random() - 0.5);

    let flippedCards = [];
    let matchedPairs = 0;
    let attempts = 0;
    let locked = false;

    const best = this.getBestRecord(`memory_${this.difficulty}`);
    this.setStats(['Tempo', 'Tentativas', 'Recorde'], ['00:00', '0', best]);
    this.startTimer((t) => this.updateStatValue(1, t));

    deck.forEach((emoji) => {
      const card = document.createElement('div');
      card.className = 'mem-card';
      card.innerHTML = `
        <div class="mem-face mem-front">?</div>
        <div class="mem-face mem-back">${emoji}</div>
      `;

      card.addEventListener('click', () => {
        if (locked || card.classList.contains('flipped') || card.classList.contains('matched')) return;

        card.classList.add('flipped');
        flippedCards.push({ card, emoji });

        if (flippedCards.length === 2) {
          locked = true;
          attempts++;
          this.updateStatValue(2, String(attempts));

          const [c1, c2] = flippedCards;
          if (c1.emoji === c2.emoji) {
            c1.card.classList.add('matched');
            c2.card.classList.add('matched');
            flippedCards = [];
            locked = false;
            matchedPairs++;

            if (matchedPairs === config.pairs) {
              const isRec = this.saveBestTime(`memory_${this.difficulty}`, this.secondsElapsed);
              setTimeout(() => {
                this.showModal(
                  '🎉',
                  'Memória Impecável!',
                  `Concluído em ${this.formatTime(this.secondsElapsed)} com ${attempts} tentativas${isRec ? ' (Novo Recorde!)' : ''}.`
                );
              }, 350);
            }
          } else {
            setTimeout(() => {
              c1.card.classList.remove('flipped');
              c2.card.classList.remove('flipped');
              flippedCards = [];
              locked = false;
            }, 750);
          }
        }
      });

      boardEl.appendChild(card);
    });
  }

  /* =========================================================================
     3. CAMPO MINADO (Minesweeper)
     ========================================================================= */

  initMinesweeper() {
    this.msFlagMode = false;
    const flagBtn = document.getElementById('ms-flag-mode');
    flagBtn.addEventListener('click', () => {
      this.msFlagMode = !this.msFlagMode;
      flagBtn.textContent = `🚩 Modo Bandeira: ${this.msFlagMode ? 'ON' : 'OFF'}`;
      flagBtn.classList.toggle('active-toggle', this.msFlagMode);
    });
  }

  startMinesweeper() {
    const cfg = this.difficulty === 'easy'
      ? { rows: 9, cols: 9, mines: 10 }
      : this.difficulty === 'medium'
      ? { rows: 12, cols: 14, mines: 26 }
      : { rows: 15, cols: 18, mines: 48 };

    const grid = Array.from({ length: cfg.rows }, () =>
      Array.from({ length: cfg.cols }, () => ({
        mine: false, revealed: false, flagged: false, count: 0
      }))
    );

    let firstClick = true;
    let flagsPlaced = 0;
    let revealedCount = 0;
    let gameOver = false;

    const best = this.getBestRecord(`ms_${this.difficulty}`);
    this.setStats(['Tempo', 'Minas', 'Recorde'], ['00:00', String(cfg.mines), best]);

    const placeMines = (safeR, safeC) => {
      let placed = 0;
      while (placed < cfg.mines) {
        const r = Math.floor(Math.random() * cfg.rows);
        const c = Math.floor(Math.random() * cfg.cols);
        if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
        if (!grid[r][c].mine) {
          grid[r][c].mine = true;
          placed++;
        }
      }

      for (let r = 0; r < cfg.rows; r++) {
        for (let c = 0; c < cfg.cols; c++) {
          if (grid[r][c].mine) continue;
          let count = 0;
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const nr = r + dr, nc = c + dc;
              if (nr >= 0 && nr < cfg.rows && nc >= 0 && nc < cfg.cols && grid[nr][nc].mine) {
                count++;
              }
            }
          }
          grid[r][c].count = count;
        }
      }
    };

    const revealCell = (r, c) => {
      if (r < 0 || r >= cfg.rows || c < 0 || c >= cfg.cols) return;
      const cell = grid[r][c];
      if (cell.revealed || cell.flagged) return;

      cell.revealed = true;
      revealedCount++;

      if (cell.count === 0 && !cell.mine) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            revealCell(r + dr, c + dc);
          }
        }
      }
    };

    const toggleFlag = (r, c) => {
      const cell = grid[r][c];
      if (cell.revealed || gameOver) return;
      cell.flagged = !cell.flagged;
      flagsPlaced += cell.flagged ? 1 : -1;
      this.updateStatValue(2, String(cfg.mines - flagsPlaced));
      renderMS();
    };

    const renderMS = (explodedPos = null) => {
      const boardEl = document.getElementById('minesweeper-board');
      boardEl.style.gridTemplateColumns = `repeat(${cfg.cols}, 1fr)`;
      boardEl.innerHTML = '';

      for (let r = 0; r < cfg.rows; r++) {
        for (let c = 0; c < cfg.cols; c++) {
          const cell = grid[r][c];
          const el = document.createElement('div');
          el.className = 'ms-cell';

          if (cell.revealed) {
            el.classList.add('revealed');
            if (cell.mine) {
              el.textContent = '💣';
              if (explodedPos && explodedPos.r === r && explodedPos.c === c) {
                el.classList.add('mine-exploded');
              }
            } else if (cell.count > 0) {
              el.textContent = cell.count;
              el.classList.add(`ms-n${cell.count}`);
            }
          } else if (cell.flagged) {
            el.textContent = '🚩';
          }

          el.addEventListener('click', () => {
            if (gameOver) return;
            if (this.msFlagMode) {
              toggleFlag(r, c);
              return;
            }
            if (cell.flagged || cell.revealed) return;

            if (firstClick) {
              firstClick = false;
              placeMines(r, c);
              this.startTimer((t) => this.updateStatValue(1, t));
            }

            if (cell.mine) {
              gameOver = true;
              grid.forEach(row => row.forEach(item => { if (item.mine) item.revealed = true; }));
              renderMS({ r, c });
              this.showModal('💥', 'BUM! Você pisou numa mina.', 'Tente novamente com mais cautela!');
              return;
            }

            revealCell(r, c);
            renderMS();

            if (revealedCount === cfg.rows * cfg.cols - cfg.mines) {
              gameOver = true;
              const isRec = this.saveBestTime(`ms_${this.difficulty}`, this.secondsElapsed);
              this.showModal(
                '🏆',
                'Campo Limpo!',
                `Você desarmou tudo em ${this.formatTime(this.secondsElapsed)}${isRec ? ' (Novo Recorde!)' : ''}!`
              );
            }
          });

          el.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            toggleFlag(r, c);
          });

          boardEl.appendChild(el);
        }
      }
    };

    renderMS();
  }

  /* =========================================================================
     4. JOGO 2048 (Teclado + Swipe Touch)
     ========================================================================= */

  init2048() {
    this.grid2048 = [];
    this.score2048 = 0;
    this.won2048 = false;

    document.addEventListener('keydown', (e) => {
      if (this.currentGame !== 'game2048') return;
      const map = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
      if (map[e.key]) {
        e.preventDefault();
        this.move2048(map[e.key]);
      }
    });

    // Suporte a gestos de deslizar (Swipe) no celular
    const boardEl = document.getElementById('board-2048');
    let touchStartX = 0, touchStartY = 0;
    boardEl.addEventListener('touchstart', (e) => {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }, { passive: true });

    boardEl.addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 25) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        this.move2048(dx > 0 ? 'right' : 'left');
      } else {
        this.move2048(dy > 0 ? 'down' : 'up');
      }
    });
  }

  start2048() {
    this.grid2048 = Array.from({ length: 4 }, () => Array(4).fill(0));
    this.score2048 = 0;
    this.won2048 = false;

    const best = localStorage.getItem('puzzlehub_2048_best') || '0';
    this.setStats(['Pontos', 'Maior Bloco', 'Recorde'], ['0', '2', best]);

    this.spawnTile2048();
    this.spawnTile2048();
    this.render2048();
  }

  spawnTile2048() {
    const empty = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (this.grid2048[r][c] === 0) empty.push({ r, c });
      }
    }
    if (empty.length === 0) return null;
    const chosen = empty[Math.floor(Math.random() * empty.length)];
    this.grid2048[chosen.r][chosen.c] = Math.random() < 0.9 ? 2 : 4;
    return chosen;
  }

  move2048(dir) {
    let moved = false;

    const slideLine = (line) => {
      const filtered = line.filter(v => v !== 0);
      const result = [];
      for (let i = 0; i < filtered.length; i++) {
        if (filtered[i] === filtered[i + 1]) {
          const merged = filtered[i] * 2;
          result.push(merged);
          this.score2048 += merged;
          i++;
        } else {
          result.push(filtered[i]);
        }
      }
      while (result.length < 4) result.push(0);
      return result;
    };

    for (let i = 0; i < 4; i++) {
      let line = [];
      for (let j = 0; j < 4; j++) {
        if (dir === 'left') line.push(this.grid2048[i][j]);
        if (dir === 'right') line.push(this.grid2048[i][3 - j]);
        if (dir === 'up') line.push(this.grid2048[j][i]);
        if (dir === 'down') line.push(this.grid2048[3 - j][i]);
      }

      const slid = slideLine(line);
      if (slid.join(',') !== line.join(',')) moved = true;

      for (let j = 0; j < 4; j++) {
        if (dir === 'left') this.grid2048[i][j] = slid[j];
        if (dir === 'right') this.grid2048[i][3 - j] = slid[j];
        if (dir === 'up') this.grid2048[j][i] = slid[j];
        if (dir === 'down') this.grid2048[3 - j][i] = slid[j];
      }
    }

    if (!moved) return;

    const spawned = this.spawnTile2048();
    const maxTile = Math.max(...this.grid2048.flat());
    const prevBest = parseInt(localStorage.getItem('puzzlehub_2048_best') || '0', 10);
    const best = Math.max(prevBest, this.score2048);
    localStorage.setItem('puzzlehub_2048_best', String(best));

    this.updateStatValue(1, String(this.score2048));
    this.updateStatValue(2, String(maxTile));
    this.updateStatValue(3, String(best));

    this.render2048(spawned);

    if (maxTile === 2048 && !this.won2048) {
      this.won2048 = true;
      this.showModal('🏆', 'Você alcançou 2048!', `Pontuação atual: ${this.score2048} pontos.`);
      return;
    }

    if (this.is2048GameOver()) {
      this.showModal('🎮', 'Sem mais movimentos!', `Pontuação final: ${this.score2048} pontos.`);
    }
  }

  is2048GameOver() {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const v = this.grid2048[r][c];
        if (v === 0) return false;
        if (r < 3 && this.grid2048[r + 1][c] === v) return false;
        if (c < 3 && this.grid2048[r][c + 1] === v) return false;
      }
    }
    return true;
  }

  render2048(spawnedPos = null) {
    const boardEl = document.getElementById('board-2048');
    boardEl.innerHTML = '';

    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const val = this.grid2048[r][c];
        const tile = document.createElement('div');
        tile.className = 'tile-2048';
        if (val > 0) {
          tile.textContent = val;
          tile.classList.add(val <= 2048 ? `t-${val}` : 't-2048');
          if (spawnedPos && spawnedPos.r === r && spawnedPos.c === c) {
            tile.classList.add('pop');
          }
        }
        boardEl.appendChild(tile);
      }
    }
  }

  /* =========================================================================
     5. LUZES APAGADAS (Lights Out - 100% Solucionável)
     ========================================================================= */

  initLightsOut() {}

  startLightsOut() {
    const size = this.difficulty === 'easy' ? 4 : this.difficulty === 'medium' ? 5 : 6;
    const shuffleClicks = this.difficulty === 'easy' ? 6 : this.difficulty === 'medium' ? 11 : 18;
    const grid = Array.from({ length: size }, () => Array(size).fill(false));

    let moves = 0;
    const best = this.getBestRecord(`lo_${this.difficulty}`);
    this.setStats(['Tempo', 'Cliques', 'Recorde'], ['00:00', '0', best]);

    const toggle = (r, c) => {
      const coords = [[r, c], [r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]];
      for (const [nr, nc] of coords) {
        if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
          grid[nr][nc] = !grid[nr][nc];
        }
      }
    };

    // Embaralha simulando cliques reais para garantir 100% de solução
    for (let i = 0; i < shuffleClicks; i++) {
      toggle(Math.floor(Math.random() * size), Math.floor(Math.random() * size));
    }
    if (grid.every(row => row.every(v => !v))) {
      toggle(1, 1);
    }

    this.startTimer((t) => this.updateStatValue(1, t));

    const renderLO = () => {
      const boardEl = document.getElementById('lightsout-board');
      boardEl.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
      boardEl.innerHTML = '';

      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          const cell = document.createElement('div');
          cell.className = 'lo-cell';
          if (grid[r][c]) cell.classList.add('lit');

          cell.addEventListener('click', () => {
            toggle(r, c);
            moves++;
            this.updateStatValue(2, String(moves));
            renderLO();

            if (grid.every(row => row.every(v => !v))) {
              const isRec = this.saveBestTime(`lo_${this.difficulty}`, this.secondsElapsed);
              this.showModal(
                '💡',
                'Todas as Luzes Apagadas!',
                `Resolvido em ${moves} cliques (${this.formatTime(this.secondsElapsed)})${isRec ? ' - Novo Recorde!' : ''}`
              );
            }
          });

          boardEl.appendChild(cell);
        }
      }
    };

    renderLO();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new PuzzleHub();
});