package com.salao.modules.notasaida;

import com.salao.modules.financeiro.ContasReceberResponseDTO;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record DocumentoSaidaResponseDTO(
        String modelo,
        String serie,
        String numero,
        Ref cliente,
        LocalDate dataEmissao,
        LocalDate dataSaida,
        String tipoFrete,
        BigDecimal valorItens,
        BigDecimal valorFrete,
        BigDecimal valorSeguro,
        BigDecimal outrasDespesas,
        BigDecimal valorDesconto,
        BigDecimal valorTotal,
        Ref condicaoPagamento,
        Ref transportadora,
        String observacoes,
        String situacao,
        String motivoCancelamento,
        LocalDateTime canceladoEm,
        List<Item> itens,
        List<ContasReceberResponseDTO> contasReceber
) {
    public record Ref(Long id, String nome) {}

    public record Item(Long itemId, String descricao, Integer quantidade, BigDecimal valorUnitario,
                       BigDecimal descontoPercentual, BigDecimal descontoUnitario, BigDecimal valorUnitarioLiquido,
                       BigDecimal descontoValor, BigDecimal valorTotal) {
        static Item from(ItemDocumento i) {
            return new Item(i.getItemId(), i.getDescricao(), i.getQuantidade(), i.getValorUnitario(),
                    i.getDescontoPercentual(), i.getDescontoUnitario(),
                    i.getValorUnitario().subtract(i.getDescontoUnitario()).setScale(2, RoundingMode.HALF_UP),
                    i.getDescontoValor(), i.getValorTotal());
        }
    }

    public static DocumentoSaidaResponseDTO from(DocumentoSaida d, List<ContasReceberResponseDTO> contas) {
        var id = d.getId();
        NotaSaida saida = d instanceof NotaSaida s ? s : null;
        var cond = d.getCondicaoPagamento();
        var transp = saida != null ? saida.getTransportadora() : null;
        return new DocumentoSaidaResponseDTO(
                id.getModelo(), id.getSerie(), id.getNumero(),
                new Ref(d.getCliente().getId(), d.getCliente().getNome()),
                d.getDataEmissao(),
                saida != null ? saida.getDataSaida() : null,
                saida != null ? saida.getTipoFrete() : null,
                d.getValorItens(),
                saida != null ? saida.getValorFrete() : BigDecimal.ZERO,
                saida != null ? saida.getValorSeguro() : BigDecimal.ZERO,
                saida != null ? saida.getOutrasDespesas() : BigDecimal.ZERO,
                d.getValorDesconto(), d.getValorTotal(),
                cond != null ? new Ref(cond.getId(), cond.getCondicao()) : null,
                transp != null ? new Ref(transp.getId(), transp.getNome()) : null,
                d.getObservacoes(), d.getSituacao(), d.getMotivoCancelamento(), d.getCanceladoEm(),
                d.getItens().stream().map(Item::from).toList(),
                contas);
    }
}
