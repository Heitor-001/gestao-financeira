import { useState, useEffect, useCallback, useMemo } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell,
    Legend
} from "recharts";

const API_URL = "http://localhost:3001/movimentacoes";
const THEME_STORAGE_KEY = "gestao-financeira-tema";

const CATEGORIAS = [
    "Salário",
    "Alimentação",
    "Transporte",
    "Moradia",
    "Saúde",
    "Lazer",
    "Educação",
    "Outros"
];

const CORES = ["#2563eb", "#16a34a", "#f59e0b", "#dc2626", "#9333ea", "#0891b2", "#64748b", "#db2777"];

function obterTemaInicial() {
    const temaSalvo = localStorage.getItem(THEME_STORAGE_KEY);
    if (temaSalvo === "escuro" || temaSalvo === "claro") {
        return temaSalvo;
    }

    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
        return "escuro";
    }

    return "claro";
}

function dataAtual() {
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = String(hoje.getMonth() + 1).padStart(2, "0");
    const dia = String(hoje.getDate()).padStart(2, "0");

    return `${ano}-${mes}-${dia}`;
}

function mesAtual() {
    return dataAtual().slice(0, 7);
}

function formatarMoeda(valor) {
    return Number(valor).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

function formatarData(data) {
    if (!data) return "";

    const [ano, mes, dia] = data.split("-");
    return `${dia}/${mes}/${ano}`;
}

function App() {
    const [tema, setTema] = useState(obterTemaInicial);
    const [movimentacoes, setMovimentacoes] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState("");

    const [mesExtrato, setMesExtrato] = useState(mesAtual());
    const [filtroCategoria, setFiltroCategoria] = useState("Todas");
    const [filtroTipo, setFiltroTipo] = useState("Todos");

    const [formulario, setFormulario] = useState({
        descricao: "",
        valor: "",
        tipo: "receita",
        categoria: "Salário",
        data: dataAtual()
    });

    // Sincroniza o tema no <html> e no localStorage
    useEffect(() => {
        document.documentElement.setAttribute("data-theme", tema);
        localStorage.setItem(THEME_STORAGE_KEY, tema);
    }, [tema]);

    function alternarTema() {
        setTema((temaAtual) => (temaAtual === "claro" ? "escuro" : "claro"));
    }

    // Cores dinâmicas para os gráficos do Recharts
    const coresGrafico = useMemo(() => {
        const escuro = tema === "escuro";
        return {
            eixo: escuro ? "#94a3b8" : "#475569",
            tooltipBg: escuro ? "#1e293b" : "#ffffff",
            tooltipBorda: escuro ? "#334155" : "#e2e8f0",
            tooltipTexto: escuro ? "#f8fafc" : "#0f172a",
            barra: escuro ? "#3b82f6" : "#2563eb"
        };
    }, [tema]);

    const carregarMovimentacoes = useCallback(async () => {
        try {
            setCarregando(true);
            setErro("");

            const resposta = await fetch(API_URL);

            if (!resposta.ok) {
                throw new Error("Não foi possível carregar as movimentações.");
            }

            const dados = await resposta.json();
            setMovimentacoes(Array.isArray(dados) ? dados : []);
        } catch (error) {
            setErro(error.message);
        } finally {
            setCarregando(false);
        }
    }, []);

    useEffect(() => {
        carregarMovimentacoes();
    }, [carregarMovimentacoes]);

    // Filtragem das movimentações
    const movimentacoesFiltradas = useMemo(() => {
        return movimentacoes.filter((item) => {
            const correspondeMes = item.data?.startsWith(mesExtrato);

            const correspondeCategoria =
                filtroCategoria === "Todas" ||
                item.categoria === filtroCategoria;

            const correspondeTipo =
                filtroTipo === "Todos" ||
                item.tipo === filtroTipo;

            return (
                correspondeMes &&
                correspondeCategoria &&
                correspondeTipo
            );
        });
    }, [
        movimentacoes,
        mesExtrato,
        filtroCategoria,
        filtroTipo
    ]);

    // Cálculos financeiros
    const receitas = useMemo(() => {
        return movimentacoesFiltradas
            .filter((item) => item.tipo === "receita")
            .reduce((total, item) => total + Number(item.valor), 0);
    }, [movimentacoesFiltradas]);

    const despesas = useMemo(() => {
        return movimentacoesFiltradas
            .filter((item) => item.tipo === "despesa")
            .reduce((total, item) => total + Number(item.valor), 0);
    }, [movimentacoesFiltradas]);

    const saldo = receitas - despesas;

    // Dados do gráfico de barras
    const dadosGraficoBarras = [
        { nome: "Receitas", valor: receitas },
        { nome: "Despesas", valor: despesas }
    ];

    // Dados do gráfico de categorias
    const dadosGraficoPizza = useMemo(() => {
        const categorias = {};

        movimentacoesFiltradas
            .filter((item) => item.tipo === "despesa")
            .forEach((item) => {
                categorias[item.categoria] =
                    (categorias[item.categoria] || 0) + Number(item.valor);
            });

        return Object.entries(categorias).map(([nome, valor]) => ({
            nome,
            valor
        }));
    }, [movimentacoesFiltradas]);

    // Atualização dos campos do formulário
    function atualizarFormulario(event) {
        const { name, value } = event.target;

        setFormulario((anterior) => ({
            ...anterior,
            [name]: value
        }));
    }

    // Cadastro de movimentação
    async function adicionarMovimentacao(event) {
        event.preventDefault();

        if (
            !formulario.descricao.trim() ||
            !formulario.categoria ||
            !formulario.data ||
            Number(formulario.valor) <= 0
        ) {
            alert("Preencha todos os campos corretamente.");
            return;
        }

        try {
            const resposta = await fetch(API_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    ...formulario,
                    valor: Number(formulario.valor)
                })
            });

            const dados = await resposta.json();

            if (!resposta.ok) {
                throw new Error(
                    dados.erro || "Erro ao cadastrar movimentação."
                );
            }

            setFormulario({
                descricao: "",
                valor: "",
                tipo: "receita",
                categoria: "Salário",
                data: dataAtual()
            });

            await carregarMovimentacoes();
        } catch (error) {
            alert(error.message);
        }
    }

    // Exclusão de movimentação
    async function excluirMovimentacao(id) {
        const confirmar = window.confirm(
            "Deseja realmente excluir esta movimentação?"
        );

        if (!confirmar) return;

        try {
            const resposta = await fetch(`${API_URL}/${id}`, {
                method: "DELETE"
            });

            if (!resposta.ok) {
                throw new Error("Não foi possível excluir a movimentação.");
            }

            await carregarMovimentacoes();
        } catch (error) {
            alert(error.message);
        }
    }

    // Exportação do extrato mensal em PDF
    function exportarPDF() {
        if (movimentacoesFiltradas.length === 0) {
            alert("Não existem movimentações para gerar o extrato.");
            return;
        }

        const doc = new jsPDF();

        const receitasPDF = movimentacoesFiltradas
            .filter((item) => item.tipo === "receita")
            .reduce((total, item) => total + Number(item.valor), 0);

        const despesasPDF = movimentacoesFiltradas
            .filter((item) => item.tipo === "despesa")
            .reduce((total, item) => total + Number(item.valor), 0);

        const saldoPDF = receitasPDF - despesasPDF;

        const [ano, mes] = mesExtrato.split("-");

        const nomeMes = new Date(
            Number(ano),
            Number(mes) - 1,
            1
        ).toLocaleDateString("pt-BR", {
            month: "long",
            year: "numeric"
        });

        const moeda = (valor) =>
            Number(valor).toLocaleString("pt-BR", {
                style: "currency",
                currency: "BRL"
            });

        doc.setFontSize(20);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(30, 41, 59);
        doc.text("EXTRATO FINANCEIRO", 14, 20);

        doc.setFontSize(11);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(90, 90, 90);

        doc.text(
            `Referência: ${nomeMes.charAt(0).toUpperCase() + nomeMes.slice(1)}`,
            14,
            29
        );

        doc.setDrawColor(200, 200, 200);
        doc.line(14, 34, 196, 34);

        doc.setFontSize(12);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(30, 41, 59);
        doc.text("Resumo do mês", 14, 44);

        autoTable(doc, {
            startY: 49,
            head: [["Receitas", "Despesas", "Saldo final"]],
            body: [[
                moeda(receitasPDF),
                moeda(despesasPDF),
                moeda(saldoPDF)
            ]],
            theme: "grid",
            headStyles: {
                fillColor: [30, 41, 59],
                textColor: [255, 255, 255],
                halign: "center"
            },
            bodyStyles: {
                halign: "center",
                fontSize: 11
            },
            columnStyles: {
                0: { textColor: [22, 163, 74] },
                1: { textColor: [220, 38, 38] },
                2: {
                    textColor: saldoPDF >= 0
                        ? [22, 163, 74]
                        : [220, 38, 38]
                }
            }
        });

        doc.setFontSize(12);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(30, 41, 59);

        doc.text(
            "Movimentações do mês",
            14,
            doc.lastAutoTable.finalY + 14
        );

        const movimentacoesOrdenadas = [...movimentacoesFiltradas]
            .sort((a, b) => a.data.localeCompare(b.data));

        const linhas = movimentacoesOrdenadas.map((item) => [
            formatarData(item.data),
            item.descricao,
            item.categoria,
            item.tipo === "receita" ? "Receita" : "Despesa",
            moeda(item.valor)
        ]);

        autoTable(doc, {
            startY: doc.lastAutoTable.finalY + 19,
            head: [[
                "Data",
                "Descrição",
                "Categoria",
                "Tipo",
                "Valor"
            ]],
            body: linhas,
            theme: "striped",
            styles: {
                fontSize: 9,
                cellPadding: 3
            },
            headStyles: {
                fillColor: [30, 41, 59],
                textColor: [255, 255, 255]
            },
            columnStyles: {
                0: { cellWidth: 23 },
                1: { cellWidth: 55 },
                2: { cellWidth: 35 },
                3: { cellWidth: 25 },
                4: { cellWidth: 40, halign: "right" }
            },
            didParseCell: (data) => {
                if (
                    data.section === "body" &&
                    data.column.index === 4
                ) {
                    const item = movimentacoesOrdenadas[data.row.index];

                    data.cell.styles.textColor =
                        item.tipo === "receita"
                            ? [22, 163, 74]
                            : [220, 38, 38];
                }
            }
        });

        const totalPaginas = doc.internal.getNumberOfPages();

        for (let i = 1; i <= totalPaginas; i++) {
            doc.setPage(i);
            doc.setFontSize(8);
            doc.setTextColor(120, 120, 120);

            doc.text(
                `Extrato financeiro - Página ${i} de ${totalPaginas}`,
                14,
                287
            );
        }

        doc.save(`extrato-financeiro-${mesExtrato}.pdf`);
    }

    // Exportação CSV
    function exportarCSV() {
        if (movimentacoesFiltradas.length === 0) {
            alert("Não existem movimentações para exportar.");
            return;
        }

        const cabecalho = [
            "Data",
            "Descrição",
            "Categoria",
            "Tipo",
            "Valor"
        ];

        const linhas = movimentacoesFiltradas.map((item) => [
            formatarData(item.data),
            item.descricao,
            item.categoria,
            item.tipo,
            Number(item.valor).toFixed(2)
        ]);

        const escapar = (valor) =>
            `"${String(valor).replace(/"/g, '""')}"`;

        const conteudo = [
            cabecalho,
            ...linhas
        ]
            .map((linha) => linha.map(escapar).join(";"))
            .join("\n");

        const blob = new Blob(
            ["\uFEFF" + conteudo],
            { type: "text/csv;charset=utf-8;" }
        );

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = `movimentacoes-${mesExtrato}.csv`;
        link.click();

        URL.revokeObjectURL(url);
    }

    return (
        <div className="container">

            <header className="header">
                <div>
                    <h1>Controle Financeiro</h1>
                    <p>Gerencie suas receitas e despesas</p>
                </div>

                <div className="botoes-exportacao">
                    <button
                        type="button"
                        onClick={alternarTema}
                        className="btn-tema"
                        aria-label="Alternar entre modo claro e escuro"
                    >
                        {tema === "claro" ? "Modo escuro" : "Modo claro"}
                    </button>

                    <button type="button" onClick={exportarPDF} className="btn-pdf">
                        Exportar PDF
                    </button>

                    <button type="button" onClick={exportarCSV} className="btn-csv">
                        Exportar CSV
                    </button>
                </div>
            </header>

            {erro && (
                <div className="mensagem-erro">
                    {erro}
                    <button type="button" onClick={carregarMovimentacoes}>
                        Tentar novamente
                    </button>
                </div>
            )}

            {/* Filtro do extrato */}
            <section className="card filtros-card">
                <h2>Extrato mensal</h2>

                <div className="filtros-grid">
                    <div className="form-group">
                        <label>Mês de referência</label>
                        <input
                            type="month"
                            value={mesExtrato}
                            onChange={(e) => setMesExtrato(e.target.value)}
                        />
                    </div>

                    <div className="form-group">
                        <label>Categoria</label>
                        <select
                            value={filtroCategoria}
                            onChange={(e) => setFiltroCategoria(e.target.value)}
                        >
                            <option value="Todas">Todas</option>

                            {CATEGORIAS.map((categoria) => (
                                <option key={categoria} value={categoria}>
                                    {categoria}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="form-group">
                        <label>Tipo</label>
                        <select
                            value={filtroTipo}
                            onChange={(e) => setFiltroTipo(e.target.value)}
                        >
                            <option value="Todos">Todos</option>
                            <option value="receita">Receitas</option>
                            <option value="despesa">Despesas</option>
                        </select>
                    </div>
                </div>
            </section>

            {/* Indicadores financeiros */}
            <section className="cards-resumo">
                <div className="card resumo-card">
                    <h3>Receitas</h3>
                    <p className="valor-receita">
                        {formatarMoeda(receitas)}
                    </p>
                </div>

                <div className="card resumo-card">
                    <h3>Despesas</h3>
                    <p className="valor-despesa">
                        {formatarMoeda(despesas)}
                    </p>
                </div>

                <div className="card resumo-card">
                    <h3>Saldo</h3>
                    <p className={saldo >= 0 ? "valor-receita" : "valor-despesa"}>
                        {formatarMoeda(saldo)}
                    </p>
                </div>
            </section>

            {/* Gráficos */}
            <section className="graficos-grid">
                <div className="card grafico-card">
                    <h2>Receitas x Despesas</h2>

                    <ResponsiveContainer width="100%" height={280}>
                        <BarChart data={dadosGraficoBarras}>
                            <XAxis
                                dataKey="nome"
                                tick={{ fill: coresGrafico.eixo }}
                                stroke={coresGrafico.eixo}
                            />
                            <YAxis
                                tick={{ fill: coresGrafico.eixo }}
                                stroke={coresGrafico.eixo}
                            />
                            <Tooltip
                                formatter={(valor) => formatarMoeda(valor)}
                                contentStyle={{
                                    backgroundColor: coresGrafico.tooltipBg,
                                    borderColor: coresGrafico.tooltipBorda,
                                    color: coresGrafico.tooltipTexto,
                                    borderRadius: "8px"
                                }}
                                itemStyle={{ color: coresGrafico.tooltipTexto }}
                            />
                            <Bar dataKey="valor" fill={coresGrafico.barra} radius={[6, 6, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>

                <div className="card grafico-card">
                    <h2>Despesas por categoria</h2>

                    {dadosGraficoPizza.length > 0 ? (
                        <ResponsiveContainer width="100%" height={280}>
                            <PieChart>
                                <Pie
                                    data={dadosGraficoPizza}
                                    dataKey="valor"
                                    nameKey="nome"
                                    cx="50%"
                                    cy="50%"
                                    outerRadius={90}
                                    label
                                >
                                    {dadosGraficoPizza.map((item, index) => (
                                        <Cell
                                            key={item.nome}
                                            fill={CORES[index % CORES.length]}
                                        />
                                    ))}
                                </Pie>

                                <Tooltip
                                    formatter={(valor) => formatarMoeda(valor)}
                                    contentStyle={{
                                        backgroundColor: coresGrafico.tooltipBg,
                                        borderColor: coresGrafico.tooltipBorda,
                                        color: coresGrafico.tooltipTexto,
                                        borderRadius: "8px"
                                    }}
                                    itemStyle={{ color: coresGrafico.tooltipTexto }}
                                />
                                <Legend
                                    wrapperStyle={{ color: coresGrafico.eixo }}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                    ) : (
                        <p className="sem-registros">
                            Não existem despesas neste período.
                        </p>
                    )}
                </div>
            </section>

            {/* Cadastro */}
            <section className="card form-card">
                <h2>Nova movimentação</h2>

                <form onSubmit={adicionarMovimentacao}>
                    <div className="form-grid">

                        <div className="form-group">
                            <label>Descrição</label>
                            <input
                                type="text"
                                name="descricao"
                                placeholder="Ex: Conta de energia"
                                value={formulario.descricao}
                                onChange={atualizarFormulario}
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label>Valor (R$)</label>
                            <input
                                type="number"
                                name="valor"
                                min="0.01"
                                step="0.01"
                                placeholder="0,00"
                                value={formulario.valor}
                                onChange={atualizarFormulario}
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label>Tipo</label>
                            <select
                                name="tipo"
                                value={formulario.tipo}
                                onChange={atualizarFormulario}
                            >
                                <option value="receita">Receita</option>
                                <option value="despesa">Despesa</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Categoria</label>
                            <select
                                name="categoria"
                                value={formulario.categoria}
                                onChange={atualizarFormulario}
                            >
                                {CATEGORIAS.map((categoria) => (
                                    <option key={categoria} value={categoria}>
                                        {categoria}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Data</label>
                            <input
                                type="date"
                                name="data"
                                value={formulario.data}
                                onChange={atualizarFormulario}
                                required
                            />
                        </div>
                    </div>

                    <button type="submit" className="btn-adicionar">
                        Adicionar movimentação
                    </button>
                </form>
            </section>

            {/* Tabela */}
            <section className="card tabela-card">
                <div className="tabela-cabecalho">
                    <h2>Movimentações</h2>

                    <span>
                        {movimentacoesFiltradas.length} registro(s)
                    </span>
                </div>

                {carregando ? (
                    <p className="sem-registros">
                        Carregando movimentações...
                    </p>
                ) : movimentacoesFiltradas.length === 0 ? (
                    <p className="sem-registros">
                        Nenhuma movimentação encontrada neste período.
                    </p>
                ) : (
                    <div className="tabela-container">
                        <table>
                            <thead>
                                <tr>
                                    <th>Data</th>
                                    <th>Descrição</th>
                                    <th>Categoria</th>
                                    <th>Tipo</th>
                                    <th>Valor</th>
                                    <th>Ações</th>
                                </tr>
                            </thead>

                            <tbody>
                                {movimentacoesFiltradas.map((item) => (
                                    <tr key={item.id}>
                                        <td>{formatarData(item.data)}</td>
                                        <td>{item.descricao}</td>
                                        <td>{item.categoria}</td>

                                        <td>
                                            <span className={
                                                item.tipo === "receita"
                                                    ? "tipo-receita"
                                                    : "tipo-despesa"
                                            }>
                                                {item.tipo === "receita"
                                                    ? "Receita"
                                                    : "Despesa"}
                                            </span>
                                        </td>

                                        <td className={
                                            item.tipo === "receita"
                                                ? "valor-receita"
                                                : "valor-despesa"
                                        }>
                                            {formatarMoeda(item.valor)}
                                        </td>

                                        <td>
                                            <button
                                                type="button"
                                                className="btn-excluir"
                                                onClick={() => excluirMovimentacao(item.id)}
                                            >
                                                Excluir
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {!carregando && movimentacoesFiltradas.length > 0 && (
                    <div className="resumo-extrato">
                        <p>
                            Total de receitas: <strong>{formatarMoeda(receitas)}</strong>
                        </p>

                        <p>
                            Total de despesas: <strong>{formatarMoeda(despesas)}</strong>
                        </p>

                        <p>
                            Saldo do período: <strong>{formatarMoeda(saldo)}</strong>
                        </p>
                    </div>
                )}
            </section>

        </div>
    );
}

export default App;