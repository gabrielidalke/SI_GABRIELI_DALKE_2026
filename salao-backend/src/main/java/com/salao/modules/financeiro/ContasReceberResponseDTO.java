package com.salao.modules.financeiro;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record ContasReceberResponseDTO(
        Long id,
        String descricao,
        BigDecimal valor,
        LocalDate dataVencimento,
        LocalDate dataRecebimento,
        String situacao,
        Boolean ativo,
        LocalDateTime criadoEm,
        ClienteInfo cliente,
        ParcelaInfo parcela,
        BigDecimal percentualDesconto,
        BigDecimal percentualMulta,
        BigDecimal percentualJuro,
        BigDecimal valorComDesconto,
        BigDecimal valorDesconto,
        BigDecimal valorMulta,
        BigDecimal valorJuro,
        BigDecimal valorRecebido,
        String tipoNota,
        NotaInfo nota,
        FormaInfo formaPagamento
) {
    public record ClienteInfo(Long id, String nome) {}
    public record NotaInfo(String modelo, String serie, String numero, Integer numeroParcela, Integer totalParcelas) {}
    public record FormaInfo(Long id, String formaPagamento) {}
    public record ParcelaInfo(Long id, Integer diasVencimento) {}

    public static ContasReceberResponseDTO from(ContasReceber c) {
        ClienteInfo cliente = c.getCliente() != null
                ? new ClienteInfo(c.getCliente().getId(), c.getCliente().getNome())
                : null;
        ParcelaInfo parcela = c.getParcela() != null
                ? new ParcelaInfo(c.getParcela().getId(), c.getParcela().getDiasVencimento())
                : null;
        return new ContasReceberResponseDTO(
                c.getId(), c.getDescricao(), c.getValor(),
                c.getDataVencimento(), c.getDataRecebimento(),
                c.getSituacao(), c.getAtivo(), c.getCriadoEm(),
                cliente, parcela,
                c.getPercentualDesconto(), c.getPercentualMulta(), c.getPercentualJuro(),
                c.getValor().subtract(CalculoBaixa.percentual(c.getValor(), c.getPercentualDesconto())),
                c.getValorDesconto(), c.getValorMulta(), c.getValorJuro(), c.getValorRecebido(),
                c.tipoDaConta(),
                c.veioDeNota() ? new NotaInfo(c.getNotaModelo(), c.getNotaSerie(), c.getNotaNumero(),
                        c.getNumeroParcela(), c.getTotalParcelas()) : null,
                c.getFormaPagamento() != null ? new FormaInfo(c.getFormaPagamento().getId(), c.getFormaPagamento().getFormaPagamento()) : null
        );
    }
}
