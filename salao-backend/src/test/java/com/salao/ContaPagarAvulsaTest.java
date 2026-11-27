package com.salao;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assumptions.assumeTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Conta a Pagar Avulsa (06/11/2026): documento do fornecedor sem nota, lançado nas parcelas da condição.
 *
 * Roda contra o banco DESCARTÁVEL salao_scratch (veja NotaEntradaFluxoTest):
 *   ./mvnw test -Dtest=ContaPagarAvulsaTest -Dsalao.integracao=true
 */
@EnabledIfSystemProperty(named = "salao.integracao", matches = "true")
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:postgresql://localhost:5432/salao_scratch",
        "spring.flyway.enabled=false",
        "spring.jpa.show-sql=false"
})
@AutoConfigureMockMvc
class ContaPagarAvulsaTest {

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;

    private long forn, condicao3060, boleto;
    private final LocalDate emissao = LocalDate.now().minusDays(5);

    @BeforeEach
    void preparaBancoDescartavel() {
        assumeTrue("salao_scratch".equals(jdbc.queryForObject("select current_database()", String.class)));
        jdbc.execute("""
                truncate table contas_pagar, contas_receber, movimentacoes_estoque, notas_entrada_itens, notas_entrada,
                    pedidos_compra_itens, pedidos_compra, fornecedores, parcelas, condicoes_pagamento, formas_pagamento, logs_sistema
                    restart identity cascade
                """);
        forn = id("insert into fornecedores(fornecedor) values ('Companhia de Energia') returning id");
        boleto = id("insert into formas_pagamento(forma_pagamento) values ('Boleto') returning id");
        condicao3060 = id("insert into condicoes_pagamento(condicao, multa, juro, desconto) values ('30/60 Boleto', 2, 1, 0) returning id");
        jdbc.update("insert into parcelas(numero_parcela, dias_vencimento, percentual, forma_pagamento_id, condicao_pagamento_id) values (1, 30, 50, ?, ?)", boleto, condicao3060);
        jdbc.update("insert into parcelas(numero_parcela, dias_vencimento, percentual, forma_pagamento_id, condicao_pagamento_id) values (2, 60, 50, ?, ?)", boleto, condicao3060);
    }

    @Test
    void criaUmaContaPorParcelaECancelaODocumentoInteiro() throws Exception {
        avulsa("1", "001", "4521", "300.00", parcelas("150.00", "150.00"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.serie").value("1"))           // "001" e "1" são a mesma série
                .andExpect(jsonPath("$.totalParcelas").value(2))
                .andExpect(jsonPath("$.valorTotal").value(300.0))
                .andExpect(jsonPath("$.situacao").value("ABERTA"))
                .andExpect(jsonPath("$.parcelas[0].descricao").value("Avulsa 4521/1 (mod. 1) - Parcela 1/2"))
                .andExpect(jsonPath("$.parcelas[0].formaPagamento.formaPagamento").value("Boleto"))
                .andExpect(jsonPath("$.parcelas[0].percentualMulta").value(2.0))
                .andExpect(jsonPath("$.parcelas[1].avulsa.numeroParcela").value(2));
        assertEquals(2, jdbc.queryForObject("select count(*) from contas_pagar where avulsa_numero = '4521'", Integer.class));

        // mesmo documento do mesmo fornecedor não entra de novo
        avulsa("1", "1", "4521", "300.00", parcelas("150.00", "150.00"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("Já existe uma conta avulsa com este Modelo / Série / Número para este fornecedor."));

        // parcela de avulsa não é cancelada sozinha na tela de Contas a Pagar
        long parcela1 = id("select id from contas_pagar where avulsa_numero = '4521' and numero_parcela = 1");
        mvc.perform(post("/api/contas-pagar/" + parcela1 + "/cancelar"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("Esta conta é uma parcela de Conta a Pagar Avulsa: cancele a conta inteira em Contas a Pagar Avulsa."));

        mvc.perform(post("/api/contas-pagar-avulsa/" + forn + "/1/1/4521/cancelar"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.situacao").value("CANCELADA"));
        assertEquals(2, jdbc.queryForObject("select count(*) from contas_pagar where avulsa_numero = '4521' and situacao = 'CANCELADA'", Integer.class));
        mvc.perform(get("/api/logs")).andExpect(jsonPath("$[0].descricao").value("Cancelou Conta Avulsa Avulsa 4521/1 (mod. 1) - Companhia de Energia"));
    }

    @Test
    void naoCancelaComParcelaPaga() throws Exception {
        avulsa("1", "1", "77", "100.00", parcelas("50.00", "50.00")).andExpect(status().isCreated());
        long parcela1 = id("select id from contas_pagar where avulsa_numero = '77' and numero_parcela = 1");
        mvc.perform(post("/api/contas-pagar/" + parcela1 + "/pagar").contentType(MediaType.APPLICATION_JSON)
                .content("{\"data\":\"" + LocalDate.now() + "\"}")).andExpect(status().isOk());

        mvc.perform(post("/api/contas-pagar-avulsa/" + forn + "/1/1/77/cancelar"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("Não é possível cancelar: existe parcela paga nesta conta."));
    }

    @Test
    void validacoesDoDocumentoEDasParcelas() throws Exception {
        avulsa("1", "1", "10", "300.00", parcelas("150.00", "100.00"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("A soma das parcelas (R$ 250.00) deve ser igual ao Valor Original (R$ 300.00)."));

        avulsa("1", "1", "10", "300.00", """
                [{"dataVencimento":"%s","valor":300}]""".formatted(emissao.minusDays(1)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("Nenhum vencimento pode ser anterior à emissão."));

        avulsa("1", "1234", "10", "300.00", parcelas("150.00", "150.00"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("A Série tem no máximo 3 dígitos (só números)."));

        avulsa("1", "1", "10", "300.00", "[]")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value("Clique em \"Gerar Parcelas\" antes de salvar."));
        assertEquals(0, jdbc.queryForObject("select count(*) from contas_pagar", Integer.class));
    }

    // ------------------------------------------------------------------ auxiliares

    private String parcelas(String v1, String v2) {
        return """
                [{"dataVencimento":"%s","valor":%s},{"dataVencimento":"%s","valor":%s,"formaPagamentoId":%d}]"""
                .formatted(emissao.plusDays(30), v1, emissao.plusDays(60), v2, boleto);
    }

    private ResultActions avulsa(String modelo, String serie, String numero, String valor, String parcelas) throws Exception {
        String json = """
                {"fornecedorId":%d,"modelo":"%s","serie":"%s","numero":"%s","dataEmissao":"%s","valorOriginal":%s,
                 "condicaoPagamentoId":%d,"observacoes":"Conta de luz","parcelas":%s}"""
                .formatted(forn, modelo, serie, numero, emissao, valor, condicao3060, parcelas);
        return mvc.perform(post("/api/contas-pagar-avulsa").contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private long id(String sql) {
        return jdbc.queryForObject(sql, Long.class);
    }
}
