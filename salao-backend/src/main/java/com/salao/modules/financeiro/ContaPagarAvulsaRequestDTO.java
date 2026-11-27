package com.salao.modules.financeiro;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

// Conta a Pagar Avulsa: um documento do fornecedor (fatura, recibo, aluguel...) sem nota de entrada,
// identificado por Modelo + Série + Número + Fornecedor e lançado nas parcelas geradas pela condição
public record ContaPagarAvulsaRequestDTO(
        @NotNull(message = "Selecione o fornecedor.") Long fornecedorId,
        @NotBlank(message = "Informe o Modelo.")
        @Pattern(regexp = "\\d{1,3}", message = "Modelo deve ter só números (até 3 dígitos).") String modelo,
        @NotBlank(message = "Informe a Série.")
        @Pattern(regexp = "\\d{1,3}", message = "A Série tem no máximo 3 dígitos (só números).") String serie,
        @NotBlank(message = "Informe o Número.")
        @Pattern(regexp = "\\d{1,9}", message = "Número deve ter só números (até 9 dígitos).") String numero,
        @NotNull(message = "Informe a data de emissão.") LocalDate dataEmissao,
        @NotNull(message = "Informe o valor original.")
        @Positive(message = "Informe o valor original.")
        @Digits(integer = 10, fraction = 2, message = "Valor original inválido (máximo 10 inteiros e 2 decimais)") BigDecimal valorOriginal,
        @NotNull(message = "Selecione a condição de pagamento.") Long condicaoPagamentoId,
        @Size(max = 500, message = "Observações devem ter no máximo 500 caracteres") String observacoes,
        @NotEmpty(message = "Clique em \"Gerar Parcelas\" antes de salvar.") List<@Valid Parcela> parcelas
) {
    public record Parcela(
            @NotNull(message = "Informe o vencimento de todas as parcelas.") LocalDate dataVencimento,
            @NotNull(message = "Informe o valor de todas as parcelas.")
            @Positive(message = "O valor de cada parcela deve ser maior que zero.") BigDecimal valor,
            Long formaPagamentoId
    ) {}
}
