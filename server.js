const express = require("express");
const mysql = require("mysql2");
const cors = require("cors");
const path = require("path");

const app = express();
app.use(express.json());
app.use(cors());
app.use(express.static("public"));

// Configuração do banco - PORTA 3307
const dbConfig = {
    host: 'localhost',
    user: 'root',
    password: '',
    port: 3306  // MUDEI PARA 3307
};

// Conexão direta (sem pool por enquanto)
let connection;

function conectarBanco() {
    connection = mysql.createConnection(dbConfig);
    
    connection.connect(async (err) => {
        if (err) {
            console.error('❌ ERRO MySQL:', err.message);
            console.log('📋 Verifique:');
            console.log('   • XAMPP está rodando como Administrador');
            console.log('   • MySQL está INICIADO no XAMPP');
            console.log('   • Porta no my.ini está 3306');
            return;
        }
        
        console.log('✅ Conectado ao MySQL!');
        await inicializarBanco();
    });

    connection.on('error', (err) => {
        console.error('❌ Erro de conexão:', err);
    });
}

async function inicializarBanco() {
    try {
        // Criar banco se não existir
        await query('CREATE DATABASE IF NOT EXISTS fitgym');
        await query('USE fitgym');
        
        // Criar tabelas
        await criarTabelas();
        console.log('✅ Banco inicializado!');
        
    } catch (error) {
        console.error('❌ Erro ao inicializar:', error.message);
    }
}

function query(sql, params = []) {
    return new Promise((resolve, reject) => {
        connection.query(sql, params, (err, results) => {
            if (err) reject(err);
            else resolve(results);
        });
    });
}

async function criarTabelas() {
    const tabelas = [
        `CREATE TABLE IF NOT EXISTS gestores (
            id INT AUTO_INCREMENT PRIMARY KEY,
            nome VARCHAR(100) NOT NULL,
            email VARCHAR(100) UNIQUE NOT NULL,
            senha VARCHAR(255) NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,
        
        `CREATE TABLE IF NOT EXISTS alunos (
            id INT AUTO_INCREMENT PRIMARY KEY,
            nome VARCHAR(100) NOT NULL,
            email VARCHAR(100) UNIQUE NOT NULL,
            telefone VARCHAR(20),
            senha VARCHAR(255) NOT NULL,
            data_cadastro DATE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,
        
        `CREATE TABLE IF NOT EXISTS equipamentos (
            id INT AUTO_INCREMENT PRIMARY KEY,
            nome VARCHAR(100) NOT NULL,
            status ENUM('ativo', 'manutencao', 'inativo') DEFAULT 'ativo',
            localizacao VARCHAR(100),
            data_cadastro DATE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,
        
        `CREATE TABLE IF NOT EXISTS exercicios (
            id INT AUTO_INCREMENT PRIMARY KEY,
            nome VARCHAR(100) NOT NULL,
            musculo VARCHAR(50),
            equipamento VARCHAR(100),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`
    ];

    for (const sql of tabelas) {
        await query(sql);
    }

    // Inserir exercícios padrão
    const count = await query('SELECT COUNT(*) as total FROM exercicios');
    if (count[0].total === 0) {
        const exercicios = [
            ['Supino Reto', 'Peito', 'Banco de supino'],
            ['Supino Inclinado', 'Peito', 'Banco inclinado'],
            ['Crucifixo', 'Peito', 'Máquina ou halteres'],
            ['Agachamento Livre', 'Pernas', 'Barra'],
            ['Leg Press', 'Pernas', 'Máquina'],
            ['Cadeira Extensora', 'Pernas', 'Máquina'],
            ['Remada Curvada', 'Costas', 'Barra'],
            ['Puxada Alta', 'Costas', 'Máquina'],
            ['Desenvolvimento', 'Ombros', 'Barra ou halteres'],
            ['Elevação Lateral', 'Ombros', 'Halteres'],
            ['Rosca Direta', 'Bíceps', 'Barra ou halteres'],
            ['Tríceps Pulley', 'Tríceps', 'Máquina'],
            ['Abdominal Crunch', 'Abdômen', 'Colchonete'],
            ['Prancha', 'Abdômen', 'Colchonete'],
            ['Esteira', 'Cardio', 'Esteira'],
            ['Bicicleta Ergométrica', 'Cardio', 'Bicicleta']
        ];

        for (const exercicio of exercicios) {
            await query(
                'INSERT INTO exercicios (nome, musculo, equipamento) VALUES (?, ?, ?)',
                exercicio
            );
        }
        console.log('✅ Exercícios inseridos!');
    }
}

// ROTAS DA API
app.post("/api/login", async (req, res) => {
    try {
        const { email, senha } = req.body;
        await query('USE fitgym');
        
        const [gestores] = await query('SELECT * FROM gestores WHERE email = ?', [email]);

        if (gestores.length === 0) {
            return res.status(401).json({ message: "Credenciais inválidas" });
        }

        const gestor = gestores[0];
        if (senha !== gestor.senha) {
            return res.status(401).json({ message: "Credenciais inválidas" });
        }

        const { senha: _, ...gestorSemSenha } = gestor;
        res.json({ message: "Login OK", gestor: gestorSemSenha });
        
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post("/api/cadastrarGestor", async (req, res) => {
    try {
        const { nome, email, senha } = req.body;
        await query('USE fitgym');
        
        const [existe] = await query('SELECT id FROM gestores WHERE email = ?', [email]);
        if (existe.length > 0) {
            return res.status(400).json({ message: "E-mail já existe" });
        }

        await query('INSERT INTO gestores (nome, email, senha) VALUES (?, ?, ?)', [nome, email, senha]);
        res.json({ message: "Gestor cadastrado!" });
        
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get("/api/alunos", async (req, res) => {
    try {
        await query('USE fitgym');
        const alunos = await query('SELECT * FROM alunos ORDER BY nome');
        res.json(alunos);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post("/api/alunos", async (req, res) => {
    try {
        const { nome, email, telefone, senha } = req.body;
        await query('USE fitgym');
        
        const [existe] = await query('SELECT id FROM alunos WHERE email = ?', [email]);
        if (existe.length > 0) {
            return res.status(400).json({ message: "E-mail já existe" });
        }

        await query(
            'INSERT INTO alunos (nome, email, telefone, senha, data_cadastro) VALUES (?, ?, ?, ?, ?)',
            [nome, email, telefone, senha, new Date().toISOString().split('T')[0]]
        );
        
        res.json({ message: "Aluno adicionado!" });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get("/api/exercicios", async (req, res) => {
    try {
        await query('USE fitgym');
        const exercicios = await query('SELECT * FROM exercicios ORDER BY nome');
        res.json(exercicios);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get("/api/estatisticas", async (req, res) => {
    try {
        await query('USE fitgym');
        const [alunos] = await query('SELECT COUNT(*) as total FROM alunos');
        const [equipamentos] = await query('SELECT COUNT(*) as total FROM equipamentos');
        
        res.json({
            totalAlunos: alunos.total,
            totalEquipamentos: equipamentos.total,
            totalTreinos: 0
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Rota principal
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Iniciar servidor
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`🚀 Servidor: http://localhost:${PORT}`);
    console.log('🔌 Tentando conectar ao MySQL...');
    conectarBanco();
});