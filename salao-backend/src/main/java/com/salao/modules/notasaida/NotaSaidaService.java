package com.salao.modules.notasaida;

import com.salao.modules.cliente.ClienteRepository;
import com.salao.modules.estoque.MovimentacaoEstoqueService;
import com.salao.modules.financeiro.ContasReceberRepository;
import com.salao.modules.log.LogSistemaService;
import com.salao.modules.pagamento.CondicaoPagamentoRepository;
import com.salao.modules.produto.Produto;
import com.salao.modules.produto.ProdutoRepository;
import com.salao.modules.transportadora.TransportadoraRepository;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

// Nota de Saída: produtos; ao conferir baixa o estoque, ao cancelar a conferida devolve
@Service
public class NotaSaidaService extends DocumentoSaidaService<NotaSaida> {

    private final NotaSaidaRepository notas;
    private final ProdutoRepository produtoRepository;
    private final TransportadoraRepository transportadoraRepository;
    private final MovimentacaoEstoqueService estoqueService;

    public NotaSaidaService(NotaSaidaRepository notas, ClienteRepository clienteRepository,
                            CondicaoPagamentoRepository condicaoRepository, ContasReceberRepository contasReceberRepository,
                            LogSistemaService logService, ProdutoRepository produtoRepository,
                            TransportadoraRepository transportadoraRepository, MovimentacaoEstoqueService estoqueService) {
        super(notas, clienteRepository, condicaoRepository, contasReceberRepository, logService);
        this.notas = notas;
        this.produtoRepository = produtoRepository;
        this.transportadoraRepository = transportadoraRepository;
        this.estoqueService = estoqueService;
    }

    @Override protected String tipo() { return "PRODUTO"; }
    @Override protected String nomeNota() { return "Nota de Saída"; }
    @Override protected String entidadeLog() { return "Notas de Saída"; }
    @Override protected String nomeItens() { return "produtos"; }
    @Override protected NotaSaida nova() { return new NotaSaida(); }
    @Override protected List<NotaSaida> todas() { return notas.findAllByOrderByDataEmissaoDescCriadoEmDesc(); }

    @Override
    protected String descricaoDoItem(Long itemId) {
        var produto = produto(itemId);
        if (!Boolean.TRUE.equals(produto.getAtivo()))
            throw new RuntimeException("O produto " + produto.getNome() + " está inativo.");
        return produto.getNome();
    }

    @Override
    protected void preencherExtras(NotaSaida nota, DocumentoSaidaRequestDTO dto) {
        if (dto.dataSaida() != null) {
            if (dto.dataSaida().isAfter(LocalDate.now()))
                throw new RuntimeException("A Data de Saída não pode ser futura.");
            if (dto.dataSaida().isBefore(dto.dataEmissao()))
                throw new RuntimeException("A Data de Saída não pode ser anterior à Data de Emissão.");
        }
        nota.setDataSaida(dto.dataSaida());
        nota.setTipoFrete(dto.tipoFrete() == null || dto.tipoFrete().isBlank() ? "CIF" : dto.tipoFrete());
        nota.setValorFrete(valor(dto.valorFrete()));
        nota.setValorSeguro(valor(dto.valorSeguro()));
        nota.setOutrasDespesas(valor(dto.outrasDespesas()));
        nota.setTransportadora(dto.transportadoraId() == null ? null
                : transportadoraRepository.findById(dto.transportadoraId())
                        .orElseThrow(() -> new RuntimeException("Transportadora não encontrada")));
    }

    @Override
    protected BigDecimal despesas(NotaSaida nota) {
        return nota.getValorFrete().add(nota.getValorSeguro()).add(nota.getOutrasDespesas());
    }

    @Override
    protected void aoConfirmar(NotaSaida nota) {
        String documento = "Saída da Nota " + nota.getId().descricao() + " - Cliente " + nota.getId().getClienteId();
        for (var item : nota.getItens())
            estoqueService.registrarSaidaDeNota(produto(item.getItemId()), item.getQuantidade(), documento);
        if (nota.getDataSaida() == null) nota.setDataSaida(LocalDate.now());
    }

    @Override
    protected void aoCancelarConferida(NotaSaida nota) {
        String documento = "Cancelamento da Nota de Saída " + nota.getId().descricao() + " - Cliente " + nota.getId().getClienteId();
        for (var item : nota.getItens())
            estoqueService.estornarSaidaDeNota(produto(item.getItemId()), item.getQuantidade(), documento);
    }

    private Produto produto(Long id) {
        return produtoRepository.findById(id).orElseThrow(() -> new RuntimeException("Produto não encontrado: " + id));
    }

    private static BigDecimal valor(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }
}
