const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const db = new sqlite3.Database('./questions.db');

db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS question_bank (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        chapter TEXT,
        qNo INTEGER,
        image TEXT,
        question TEXT,
        optA TEXT,
        optB TEXT,
        optC TEXT,
        optD TEXT,
        answer TEXT
    )`);
});

app.get('/api/questions', (req, res) => {
    db.all("SELECT * FROM question_bank ORDER BY chapter, qNo", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/questions', (req, res) => {
    const { chapter, qNo, image, question, optA, optB, optC, optD, answer } = req.body;
    db.run(
        `INSERT INTO question_bank (chapter, qNo, image, question, optA, optB, optC, optD, answer) VALUES (?,?,?,?,?,?,?,?,?)`,
        [chapter, qNo, image, question, optA, optB, optC, optD, answer],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: this.lastID });
        }
    );
});

app.put('/api/questions/:id', (req, res) => {
    const { chapter, qNo, image, question, optA, optB, optC, optD, answer } = req.body;
    db.run(
        `UPDATE question_bank SET chapter=?, qNo=?, image=?, question=?, optA=?, optB=?, optC=?, optD=?, answer=? WHERE id=?`,
        [chapter, qNo, image, question, optA, optB, optC, optD, answer, req.params.id],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ updated: this.changes });
        }
    );
});

app.delete('/api/questions/:id', (req, res) => {
    db.run(`DELETE FROM question_bank WHERE id=?`, req.params.id, function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ deleted: this.changes });
    });
});

// POST multiple questions (Bulk Import) - SUPER SAFE VERSION
app.post('/api/questions/bulk', (req, res) => {
    const questions = req.body;
    if (!Array.isArray(questions)) return res.status(400).json({ error: "Expected an array of questions." });

    let hasError = false;
    let errorMsg = "";

    db.serialize(() => {
        db.run("BEGIN TRANSACTION");
        
        const stmt = db.prepare(`INSERT INTO question_bank (chapter, qNo, image, question, optA, optB, optC, optD, answer) VALUES (?,?,?,?,?,?,?,?,?)`);
        
        questions.forEach(q => {
            stmt.run([
                q.chapter || 'Uncategorized', 
                q.qNo || 0, 
                q.image || '', 
                q.question || '', 
                q.optA || '', 
                q.optB || '', 
                q.optC || '', 
                q.optD || '', 
                q.answer || 'A'
            ], function(err) {
                if (err) {
                    hasError = true;
                    errorMsg = err.message;
                }
            });
        });
        
        stmt.finalize();
        
        db.run("COMMIT", function(err) {
            if (hasError || err) {
                return res.status(500).json({ error: errorMsg || err.message });
            }
            res.json({ message: `Success! Imported ${questions.length} questions.` });
        });
    });
});

app.listen(3002, () => console.log('Server running at http://localhost:3002'));