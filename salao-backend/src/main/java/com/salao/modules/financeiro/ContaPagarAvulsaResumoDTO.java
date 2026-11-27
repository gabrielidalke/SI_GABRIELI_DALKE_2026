package com.salao.modules.financeiro;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

// Uma linha da lista de Contas a Pagar Avulsa: o documento com as parcelas dele
public record ContaPagarAvulsaResumoDTO(
        Long fornecedorId,
        String fornecedorNome,
        String modelo,
        String serie,
        String numero,
        LocalDate dataEmissao,
        BigDecimal valorTotal,
        int totalParcelas,
        long parcelasPagas,
        String situacao,           // ABERTA, PAGA (todas pagas) ou CANCELADA
        String observacoes,
        List<ContasPagarResponseDTO> parcelas
) {}
