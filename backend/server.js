const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// Banco de dados em memória com exemplos iniciais
let movimentacoes = [
  {
    id: 1,
    descricao: 'Mesada / Salário',
    valor: 1200,
    tipo: 'receita',
    categoria: 'Renda',
    data: '2026-12-01'
  },
  {
    id: 2,
    descricao: 'Supermercado',
    valor: 250,
    tipo: 'despesa',
    categoria: 'Alimentação',
    data: '2026-12-01'
  },
  {
    id: 3,
    descricao: 'Passagem / Transporte',
    valor: 80,
    tipo: 'despesa',
    categoria: 'Transporte',
    data: '2026-12-02'
  }
];

// 1. GET /movimentacoes - Listar registros (com filtro opcional por categoria e/ou mês)
app.get('/movimentacoes', (req, res) => {
  const { categoria, mes } = req.query;
  let resultado = movimentacoes;

  if (categoria && categoria !== 'Todas') {
    resultado = resultado.filter(
      (item) => item.categoria.toLowerCase() === categoria.toLowerCase()
    );
  }

  if (mes) {
    resultado = resultado.filter((item) => item.data.startsWith(mes));
  }

  res.json(resultado);
});

// 2. POST /movimentacoes - Criar registro
app.post('/movimentacoes', (req, res) => {
  const { descricao, valor, tipo, categoria, data } = req.body;

  if (!descricao || !valor || !tipo || !categoria || !data) {
    return res.status(400).json({ erro: 'Todos os campos são obrigatórios.' });
  }

  const novaMovimentacao = {
    id: Date.now(),
    descricao,
    valor: Number(valor),
    tipo, // 'receita' ou 'despesa'
    categoria,
    data
  };

  movimentacoes.push(novaMovimentacao);
  res.status(201).json(novaMovimentacao);
});

// 3. DELETE /movimentacoes/:id - Excluir registro
app.delete('/movimentacoes/:id', (req, res) => {
  const id = Number(req.params.id);
  const tamanhoInicial = movimentacoes.length;

  movimentacoes = movimentacoes.filter((item) => item.id !== id);

  if (movimentacoes.length === tamanhoInicial) {
    return res.status(404).json({ erro: 'Movimentação não encontrada.' });
  }

  res.status(204).send();
});

app.listen(3001, () => {
  console.log('API rodando em http://localhost:3001');
});
