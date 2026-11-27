package com.salao.modules.financeiro;

import com.salao.modules.fornecedor.FornecedorRepository;
import com.salao.modules.log.LogSistemaService;
import com.salao.modules.pagamento.CondicaoPagamentoRepository;
import com.salao.modules.pagamento.FormaPagamentoRepository;
import com.salao.modules.pagamento.Parcela;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Objects;

// Conta a Pagar Avulsa (igual ao projeto de referência): o documento gera uma conta a pagar por parcela.
// As parcelas são pagas pela tela de Contas a Pagar; o cancelamento é do documento inteiro.
@Service
@RequiredArgsConstructor
public class ContaPagarAvulsaService {

    private static final LocalDate DATA_MINIMA = LocalDate.of(2000, 1, 1);

    private final ContasPagarRepository repository;
    private final FornecedorRepository fornecedorRepository;
    private final CondicaoPagamentoRepository condicaoRepository;
    private final FormaPagamentoRepository formaRepository;
    private final LogSistemaService logService;

    public List<ContaPagarAvulsaResumoDTO> listar() {
        var porDocumento = new LinkedHashMap<String, List<ContasPagar>>();
        for (var c : repository.findByAvulsaNumeroIsNotNullOrderByIdDesc())
            porDocumento.computeIfAbsent(chave(c), k -> new ArrayList<>()).add(c);
        return porDocumento.values().stream().map(this::resumo).toList();
    }

    @Transactional
    public ContaPagarAvulsaResumoDTO criar(ContaPagarAvulsaRequestDTO dto) {
        var fornecedor = fornecedorRepository.findById(dto.fornecedorId())
                .orElseThrow(() -> new RuntimeException("Fornecedor não encontrado"));
        if (!Boolean.TRUE.equals(fornecedor.getAtivo()))
            throw new RuntimeException("Fornecedor inativo.");
        var condicao = condicaoRepository.findById(dto.condicaoPagamentoId())
                .orElseThrow(() -> new RuntimeException("Condição de pagamento não encontrada"));

        String modelo = semZerosAEsquerda(dto.modelo()), serie = semZerosAEsquerda(dto.serie()), numero = semZerosAEsquerda(dto.numero());
        if (!repository.findAvulsa(dto.fornecedorId(), modelo, serie, numero).isEmpty())
            throw new RuntimeException("Já existe uma conta avulsa com este Modelo / Série / Número para este fornecedor.");

        if (dto.dataEmissao().isAfter(LocalDate.now()))
            throw new RuntimeException("Data de emissão não pode ser posterior à data atual.");
        if (dto.dataEmissao().isBefore(DATA_MINIMA))
            throw new RuntimeException("Data de emissão inválida.");

        BigDecimal soma = BigDecimal.ZERO;
        for (var p : dto.parcelas()) {
            if (p.dataVencimento().isBefore(dto.dataEmissao()))
                throw new RuntimeException("Nenhum vencimento pode ser anterior à emissão.");
            if (p.dataVencimento().isAfter(LocalDate.now().plusYears(10)))
                throw new RuntimeException("Data de vencimento inválida (deve ser até " + LocalDate.now().plusYears(10).getYear() + ").");
            soma = soma.add(p.valor());
        }
        BigDecimal original = dto.valorOriginal().setScale(2, RoundingMode.HALF_UP);
        if (soma.setScale(2, RoundingMode.HALF_UP).compareTo(original) != 0)
            throw new RuntimeException("A soma das parcelas (R$ " + soma.setScale(2, RoundingMode.HALF_UP)
                    + ") deve ser igual ao Valor Original (R$ " + original + ").");

        // parcela da condição (para a forma de pagamento padrão), pela ordem
        List<Parcela> daCondicao = condicao.getParcelas().stream()
                .sorted(Comparator.comparing(Parcela::getNumeroParcela)).toList();
        int total = dto.parcelas().size();
        String documento = descricao(modelo, serie, numero);

        for (int i = 0; i < total; i++) {
            var p = dto.parcelas().get(i);
            var parcelaCondicao = i < daCondicao.size() ? daCondicao.get(i) : null;
            var forma = p.formaPagamentoId() != null
                    ? formaRepository.findById(p.formaPagamentoId()).orElseThrow(() -> new RuntimeException("Forma de pagamento não encontrada"))
                    : parcelaCondicao != null ? parcelaCondicao.getFormaPagamento() : null;
            repository.save(ContasPagar.builder()
                    .descricao(documento + " - Parcela " + (i + 1) + "/" + total)
                    .valor(p.valor())
                    .dataVencimento(p.dataVencimento())
                    .situacao("ABERTA")
                    .fornecedor(fornecedor)
                    .parcela(parcelaCondicao)
                    .formaPagamento(forma)
                    .percentualDesconto(Objects.requireNonNullElse(condicao.getDesconto(), BigDecimal.ZERO))
                    .percentualMulta(Objects.requireNonNullElse(condicao.getMulta(), BigDecimal.ZERO))
                    .percentualJuro(Objects.requireNonNullElse(condicao.getJuro(), BigDecimal.ZERO))
                    .avulsaModelo(modelo).avulsaSerie(serie).avulsaNumero(numero)
                    .dataEmissao(dto.dataEmissao())
                    .numeroParcela(i + 1).totalParcelas(total)
                    .observacoes(dto.observacoes() == null || dto.observacoes().isBlank() ? null : dto.observacoes().trim())
                    .build());
        }

        logService.registrar("Contas a Pagar Avulsa", "CRIOU",
                "Criou Conta Avulsa " + documento + " - " + fornecedor.getFornecedor() + " - " + total + " parcela(s)");
        return resumo(repository.findAvulsa(dto.fornecedorId(), modelo, serie, numero));
    }

    // Cancela o documento inteiro; não é possível se alguma parcela já foi paga
    @Transactional
    public ContaPagarAvulsaResumoDTO cancelar(Long fornecedorId, String modelo, String serie, String numero) {
        var contas = repository.findAvulsa(fornecedorId, semZerosAEsquerda(modelo), semZerosAEsquerda(serie), semZerosAEsquerda(numero));
        if (contas.isEmpty())
            throw new RuntimeException("Conta avulsa não encontrada.");
        if (contas.stream().anyMatch(c -> "PAGA".equals(c.getSituacao())))
            throw new RuntimeException("Não é possível cancelar: existe parcela paga nesta conta.");
        if (contas.stream().allMatch(c -> "CANCELADA".equals(c.getSituacao())))
            throw new RuntimeException("Esta conta avulsa já está cancelada.");
        contas.forEach(c -> c.setSituacao("CANCELADA"));
        repository.saveAll(contas);

        var primeira = contas.get(0);
        logService.registrar("Contas a Pagar Avulsa", "CANCELOU", "Cancelou Conta Avulsa "
                + descricao(primeira.getAvulsaModelo(), primeira.getAvulsaSerie(), primeira.getAvulsaNumero())
                + " - " + primeira.getFornecedor().getFornecedor());
        return resumo(contas);
    }

    private ContaPagarAvulsaResumoDTO resumo(List<ContasPagar> contas) {
        var ordenadas = contas.stream()
                .sorted(Comparator.comparing(ContasPagar::getNumeroParcela, Comparator.nullsLast(Integer::compareTo))).toList();
        var c = ordenadas.get(0);
        long pagas = ordenadas.stream().filter(x -> "PAGA".equals(x.getSituacao())).count();
        boolean canceladas = ordenadas.stream().allMatch(x -> "CANCELADA".equals(x.getSituacao()));
        String situacao = canceladas ? "CANCELADA" : pagas == ordenadas.size() ? "PAGA" : "ABERTA";
        BigDecimal total = ordenadas.stream().map(ContasPagar::getValor).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new ContaPagarAvulsaResumoDTO(
                c.getFornecedor().getId(), c.getFornecedor().getFornecedor(),
                c.getAvulsaModelo(), c.getAvulsaSerie(), c.getAvulsaNumero(), c.getDataEmissao(),
                total, ordenadas.size(), pagas, situacao, c.getObservacoes(),
                ordenadas.stream().map(ContasPagarResponseDTO::from).toList());
    }

    private static String chave(ContasPagar c) {
        return c.getFornecedor().getId() + "|" + c.getAvulsaModelo() + "|" + c.getAvulsaSerie() + "|" + c.getAvulsaNumero();
    }

    private static String descricao(String modelo, String serie, String numero) {
        return "Avulsa " + numero + "/" + serie + " (mod. " + modelo + ")";
    }

    // "001" e "1" são a mesma série
    private static String semZerosAEsquerda(String s) {
        return s == null ? "" : s.trim().replaceFirst("^0+(?=\\d)", "");
    }
}
