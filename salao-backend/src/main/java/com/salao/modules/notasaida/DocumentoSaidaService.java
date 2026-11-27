package com.salao.modules.notasaida;

import com.salao.modules.cliente.Cliente;
import com.salao.modules.cliente.ClienteRepository;
import com.salao.modules.financeiro.ContasReceber;
import com.salao.modules.financeiro.ContasReceberRepository;
import com.salao.modules.financeiro.ContasReceberResponseDTO;
import com.salao.modules.log.LogSistemaService;
import com.salao.modules.notaentrada.DescontoItem;
import com.salao.modules.pagamento.CondicaoPagamentoRepository;
import com.salao.modules.pagamento.GeradorParcelas;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;

/**
 * Regras comuns da Nota de Saída e da Nota de Serviço (iguais às do projeto de referência):
 * a nota nasce PENDENTE; ao ser conferida gera as contas a receber pelas parcelas da condição de pagamento
 * (e a de saída baixa o estoque); só pode ser cancelada com motivo, e não se alguma conta já foi recebida.
 */
public abstract class DocumentoSaidaService<T extends DocumentoSaida> {

    private static final LocalDate DATA_MINIMA = LocalDate.of(2000, 1, 1);

    protected final JpaRepository<T, DocumentoSaidaId> repository;
    protected final ClienteRepository clienteRepository;
    protected final CondicaoPagamentoRepository condicaoRepository;
    protected final ContasReceberRepository contasReceberRepository;
    protected final LogSistemaService logService;

    protected DocumentoSaidaService(JpaRepository<T, DocumentoSaidaId> repository, ClienteRepository clienteRepository,
                                    CondicaoPagamentoRepository condicaoRepository,
                                    ContasReceberRepository contasReceberRepository, LogSistemaService logService) {
        this.repository = repository;
        this.clienteRepository = clienteRepository;
        this.condicaoRepository = condicaoRepository;
        this.contasReceberRepository = contasReceberRepository;
        this.logService = logService;
    }

    // ------------------------------------------------------------------ o que muda entre saída e serviço

    protected abstract String tipo();                 // PRODUTO / SERVICO (tipo da conta a receber)
    protected abstract String nomeNota();             // "Nota de Saída" / "Nota de Serviço"
    protected abstract String entidadeLog();          // "Notas de Saída" / "Notas de Serviço"
    protected abstract String nomeItens();            // "produtos" / "serviços"
    protected abstract T nova();
    protected abstract List<T> todas();

    // nome do produto/serviço; barra item inexistente ou inativo
    protected abstract String descricaoDoItem(Long itemId);

    // frete, seguro, transportadora, data de saída... (só a de saída tem)
    protected void preencherExtras(T nota, DocumentoSaidaRequestDTO dto) {}

    protected BigDecimal despesas(T nota) { return BigDecimal.ZERO; }

    protected void aoConfirmar(T nota) {}

    protected void aoCancelarConferida(T nota) {}

    // ------------------------------------------------------------------ consultas

    public List<DocumentoSaidaResumoDTO> listar() {
        return todas().stream().map(DocumentoSaidaResumoDTO::from).toList();
    }

    public DocumentoSaidaResponseDTO buscar(DocumentoSaidaId id) {
        return responder(buscarEntidade(id));
    }

    public boolean existe(DocumentoSaidaId id) {
        return repository.existsById(normalizar(id));
    }

    // ------------------------------------------------------------------ cadastro (sempre PENDENTE)

    @Transactional
    public DocumentoSaidaResponseDTO criar(DocumentoSaidaRequestDTO dto) {
        var id = normalizar(new DocumentoSaidaId(dto.modelo(), dto.serie(), dto.numero(), dto.clienteId()));
        if (repository.existsById(id))
            throw new RuntimeException("Já existe uma " + nomeNota() + " com este Modelo / Série / Número para este cliente.");
        T nota = nova();
        nota.setId(id);
        nota.setCliente(buscarClienteAtivo(dto.clienteId()));
        nota.setSituacao("PENDENTE");
        preencher(nota, dto);
        repository.save(nota);
        logService.registrar(entidadeLog(), "CRIOU", "Criou " + nomeNota() + " " + descricao(nota));
        return responder(nota);
    }

    @Transactional
    public DocumentoSaidaResponseDTO atualizar(DocumentoSaidaId chave, DocumentoSaidaRequestDTO dto) {
        T nota = buscarEntidade(chave);
        if (!"PENDENTE".equals(nota.getSituacao()))
            throw new RuntimeException("A nota está com situação " + nota.getSituacao() + " e não pode mais ser editada.");
        var doDto = normalizar(new DocumentoSaidaId(dto.modelo(), dto.serie(), dto.numero(), dto.clienteId()));
        if (!doDto.equals(nota.getId()))
            throw new RuntimeException("A chave da nota (Modelo, Série, Número e Cliente) não pode ser alterada.");
        preencher(nota, dto);
        repository.save(nota);
        logService.registrar(entidadeLog(), "EDITOU", "Editou " + nomeNota() + " " + descricao(nota));
        return responder(nota);
    }

    // ------------------------------------------------------------------ conferência

    @Transactional
    public DocumentoSaidaResponseDTO confirmar(DocumentoSaidaId chave) {
        T nota = buscarEntidade(chave);
        if (!"PENDENTE".equals(nota.getSituacao()))
            throw new RuntimeException("A nota não pode ser confirmada porque está com situação " + nota.getSituacao() + ".");
        if (nota.getItens().isEmpty())
            throw new RuntimeException("A nota não pode ser confirmada porque não possui " + nomeItens() + ".");
        if (nota.getCondicaoPagamento() == null)
            throw new RuntimeException("A " + nomeNota().toLowerCase() + " não possui uma condição de pagamento.");

        aoConfirmar(nota);
        gerarContasReceber(nota);
        nota.setSituacao("CONFERIDA");
        repository.save(nota);
        logService.registrar(entidadeLog(), "CONFIRMOU", "Conferiu " + nomeNota() + " " + descricao(nota));
        return responder(nota);
    }

    // ------------------------------------------------------------------ cancelamento

    @Transactional
    public DocumentoSaidaResponseDTO cancelar(DocumentoSaidaId chave, String motivo) {
        if (motivo == null || motivo.isBlank())
            throw new RuntimeException("O motivo do cancelamento é obrigatório.");
        T nota = buscarEntidade(chave);
        if ("CANCELADA".equals(nota.getSituacao()))
            throw new RuntimeException("A " + nomeNota().toLowerCase() + " já está cancelada.");

        if ("CONFERIDA".equals(nota.getSituacao())) {
            var contas = contasDa(nota);
            if (contas.stream().anyMatch(c -> "RECEBIDA".equals(c.getSituacao())))
                throw new RuntimeException("Há contas a receber já recebidas para esta nota: não é possível cancelá-la.");
            aoCancelarConferida(nota);
            contas.forEach(c -> c.setSituacao("CANCELADA"));
            contasReceberRepository.saveAll(contas);
        }

        nota.setSituacao("CANCELADA");
        nota.setMotivoCancelamento(motivo.trim());
        nota.setCanceladoEm(LocalDateTime.now());
        repository.save(nota);
        logService.registrar(entidadeLog(), "CANCELOU", "Cancelou " + nomeNota() + " " + descricao(nota) + ". Motivo: " + motivo.trim());
        return responder(nota);
    }

    // ------------------------------------------------------------------ auxiliares

    private void preencher(T nota, DocumentoSaidaRequestDTO dto) {
        if (dto.dataEmissao().isAfter(LocalDate.now()))
            throw new RuntimeException("A Data de Emissão não pode ser futura.");
        if (dto.dataEmissao().isBefore(DATA_MINIMA))
            throw new RuntimeException("Data de emissão inválida.");
        nota.setDataEmissao(dto.dataEmissao());
        nota.setCondicaoPagamento(dto.condicaoPagamentoId() == null ? null
                : condicaoRepository.findById(dto.condicaoPagamentoId())
                        .orElseThrow(() -> new RuntimeException("Condição de pagamento não encontrada")));
        nota.setObservacoes(dto.observacoes() == null || dto.observacoes().isBlank() ? null : dto.observacoes().trim());

        var vistos = new HashSet<Long>();
        BigDecimal bruto = BigDecimal.ZERO, descontos = BigDecimal.ZERO;
        nota.getItens().clear();
        for (var i : dto.itens()) {
            if (!vistos.add(i.itemId()))
                throw new RuntimeException("Este item já foi adicionado à nota.");
            String nome = descricaoDoItem(i.itemId());
            var qtd = BigDecimal.valueOf(i.quantidade());
            var desconto = DescontoItem.calcular(nome, qtd, i.valorUnitario(), i.descontoPercentual(), i.descontoUnitario());
            var valorBruto = qtd.multiply(i.valorUnitario()).setScale(2, RoundingMode.HALF_UP);
            nota.getItens().add(ItemDocumento.builder()
                    .itemId(i.itemId()).descricao(nome).quantidade(i.quantidade())
                    .valorUnitario(i.valorUnitario().setScale(2, RoundingMode.HALF_UP))
                    .descontoPercentual(desconto.percentual()).descontoUnitario(desconto.unitario())
                    .descontoValor(desconto.total())
                    .valorTotal(valorBruto.subtract(desconto.total()))
                    .build());
            bruto = bruto.add(valorBruto);
            descontos = descontos.add(desconto.total());
        }

        preencherExtras(nota, dto);
        nota.setValorItens(bruto);
        nota.setValorDesconto(descontos);
        nota.setValorTotal(bruto.subtract(descontos).add(despesas(nota)));
    }

    private void gerarContasReceber(T nota) {
        var id = nota.getId();
        var condicao = nota.getCondicaoPagamento();
        String base = nomeNota() + " " + id.descricao();
        for (var p : GeradorParcelas.calcular(condicao, nota.getValorTotal(), nota.getDataEmissao())) {
            contasReceberRepository.save(ContasReceber.builder()
                    .descricao(base + " - Parcela " + p.numero() + "/" + p.total())
                    .valor(p.valor())
                    .dataVencimento(p.dataVencimento())
                    .situacao("ABERTA")
                    .cliente(nota.getCliente())
                    .parcela(p.parcela())
                    .formaPagamento(p.parcela() != null ? p.parcela().getFormaPagamento() : null)
                    .percentualDesconto(Objects.requireNonNullElse(condicao.getDesconto(), BigDecimal.ZERO))
                    .percentualMulta(Objects.requireNonNullElse(condicao.getMulta(), BigDecimal.ZERO))
                    .percentualJuro(Objects.requireNonNullElse(condicao.getJuro(), BigDecimal.ZERO))
                    .tipoNota(tipo())
                    .notaModelo(id.getModelo()).notaSerie(id.getSerie()).notaNumero(id.getNumero()).notaClienteId(id.getClienteId())
                    .dataEmissao(nota.getDataEmissao())
                    .numeroParcela(p.numero()).totalParcelas(p.total())
                    .build());
        }
    }

    private List<ContasReceber> contasDa(T nota) {
        var id = nota.getId();
        return contasReceberRepository.findByNota(tipo(), id.getModelo(), id.getSerie(), id.getNumero(), id.getClienteId());
    }

    protected DocumentoSaidaResponseDTO responder(T nota) {
        return DocumentoSaidaResponseDTO.from(nota, contasDa(nota).stream().map(ContasReceberResponseDTO::from).toList());
    }

    protected String descricao(T nota) {
        return nota.getId().descricao() + " - " + nota.getCliente().getNome();
    }

    private T buscarEntidade(DocumentoSaidaId id) {
        return repository.findById(normalizar(id))
                .orElseThrow(() -> new RuntimeException(nomeNota() + " não encontrada."));
    }

    private Cliente buscarClienteAtivo(Long id) {
        var cliente = clienteRepository.findById(id).orElseThrow(() -> new RuntimeException("Cliente não encontrado"));
        if (!Boolean.TRUE.equals(cliente.getAtivo()))
            throw new RuntimeException("Cliente inativo.");
        return cliente;
    }

    // "001" e "1" são a mesma série / número
    private static DocumentoSaidaId normalizar(DocumentoSaidaId id) {
        return new DocumentoSaidaId(semZeros(id.getModelo()), semZeros(id.getSerie()), semZeros(id.getNumero()), id.getClienteId());
    }

    private static String semZeros(String s) {
        return s == null ? "" : s.trim().replaceFirst("^0+(?=\\d)", "");
    }
}
