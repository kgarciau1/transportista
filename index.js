const express = require('express')
const cors = require('cors')
const { Pool } = require('pg')

const app = express()
const PORT = process.env.PORT || 3000

// Middlewares
app.use(cors())
app.use(express.json()) // ¡IMPORTANTE para que funcione el POST!

// Conexión a Postgres (Render te da DATABASE_URL)
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }   // necesario en Render free
})

// Crear tabla si no existe
const initDb = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS conductores (
      id SERIAL PRIMARY KEY,
      nombre VARCHAR(50) NOT NULL,
      apellido VARCHAR(50) NOT NULL,
      licencia VARCHAR(20) UNIQUE NOT NULL,
      telefono VARCHAR(15),
      fecha_registro DATE NOT NULL DEFAULT CURRENT_DATE
    )
  `)
  console.log('Tabla conductores lista')
}

// ENDPOINTS

// 1) Registrar Conductor (POST)
app.post('/conductores', async (req, res) => {
  try {
    const { nombre, apellido, licencia, telefono } = req.body

    if (!nombre || !apellido || !licencia) {
      return res.status(400).json({ error: 'nombre, apellido y licencia son obligatorios' })
    }

    const query = `
      INSERT INTO conductores (nombre, apellido, licencia, telefono)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `
    const values = [nombre, apellido, licencia, telefono || null]
    const result = await pool.query(query, values)

    res.status(201).json(result.rows[0])
  } catch (err) {
    console.error(err)
    if (err.code === '23505') { // unique_violation
      return res.status(409).json({ error: 'La licencia ya está registrada' })
    }
    res.status(500).json({ error: 'Error interno del servidor' })
  }
})

// 2) Consulta Conductor por licencia (GET)
app.get('/conductores/:licencia', async (req, res) => {
  try {
    const { licencia } = req.params
    const result = await pool.query(
      'SELECT * FROM conductores WHERE licencia = $1',
      [licencia]
    )

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Conductor no encontrado' })
    }

    res.json(result.rows[0])
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Error interno del servidor' })
  }
})

// 3) Enlista Conductores (GET)
app.get('/conductores', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM conductores ORDER BY id'
    )
    res.json(result.rows)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Error interno del servidor' })
  }
})

// Iniciar
initDb().then(() => {
  app.listen(PORT, () => {
    console.log(`Servidor escuchando en puerto ${PORT}`)
  })
}).catch(err => {
  console.error('Error inicializando DB', err)
  process.exit(1)
})
