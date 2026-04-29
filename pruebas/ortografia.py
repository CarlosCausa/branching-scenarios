from dash import Dash, html, dcc, Input, Output, State, ALL

app = Dash(__name__)
app.title = "Prueba de Ortografía — Contact Center"

questions = [
    # A. Ortografía básica
    {"id":1, "section":"A. Ortografía básica", "text":"¿Cuál está bien escrita?",
     "options":[("a","Exepción"),("b","Excepción"),("c","Excepsión")], "answer":"b"},
    {"id":2, "section":"A. Ortografía básica", "text":"¿Cuál está bien escrita?",
     "options":[("a","Inmediatamente"),("b","Inmediatamete"),("c","Inmmediatamente")], "answer":"a"},
    {"id":3, "section":"A. Ortografía básica", "text":"¿Cuál está bien escrita?",
     "options":[("a","Suscripción"),("b","Suscrición"),("c","Susscripción")], "answer":"a"},
    {"id":4, "section":"A. Ortografía básica", "text":"¿Cuál está bien escrita?",
     "options":[("a","Recolectar"),("b","Recojer"),("c","Recojér")], "answer":"a"},
    {"id":5, "section":"A. Ortografía básica", "text":"¿Cuál está bien escrita?",
     "options":[("a","¿Cuánto?"),("b","¿Cuanto?"),("c","¿Cuántto?")], "answer":"a"},
    {"id":6, "section":"A. Ortografía básica", "text":"¿Cuál está bien escrita?",
     "options":[("a","Beneficio"),("b","Veneficio"),("c","Benefisio")], "answer":"a"},
    {"id":7, "section":"A. Ortografía básica", "text":"¿Cuál está bien escrita?",
     "options":[("a","Hígado"),("b","Higado"),("c","Ígado")], "answer":"a"},
    {"id":8, "section":"A. Ortografía básica", "text":"¿Cuál está bien escrita?",
     "options":[("a","Útil"),("b","Util"),("c","Uthil")], "answer":"a"},
    {"id":9, "section":"A. Ortografía básica", "text":"¿Cuál está bien escrita?",
     "options":[("a","Dirigió"),("b","Dirigio"),("c","Dirigío")], "answer":"a"},
    {"id":10,"section":"A. Ortografía básica", "text":"¿Cuál está bien escrita?",
     "options":[("a","Examenes"),("b","Exámenes"),("c","Éxamenes")], "answer":"b"},

    # B. Homófonos y expresiones
    {"id":11,"section":"B. Homófonos y expresiones", "text":"___ 25 clientes a la espera.",
     "options":[("a","hay"),("b","ahí"),("c","ay")], "answer":"a"},
    {"id":12,"section":"B. Homófonos y expresiones", "text":"Ojalá ___ todo bien.",
     "options":[("a","vaya"),("b","valla"),("c","baya")], "answer":"a"},
    {"id":13,"section":"B. Homófonos y expresiones", "text":"El archivo no se ha ___ correctamente.",
     "options":[("a","echo"),("b","hecho")], "answer":"b"},
    {"id":14,"section":"B. Homófonos y expresiones", "text":"Si el sistema no ___ la impresora, reiníciela.",
     "options":[("a","halla"),("b","haya"),("c","aya")], "answer":"a"},
    {"id":15,"section":"B. Homófonos y expresiones", "text":"Por favor, abra un ___ para este cliente.",
     "options":[("a","cazo"),("b","caso")], "answer":"b"},
    {"id":16,"section":"B. Homófonos y expresiones", "text":"___ llamado antes para confirmar la visita.",
     "options":[("a","He"),("b","Eh"),("c","E")], "answer":"a"},
    {"id":17,"section":"B. Homófonos y expresiones", "text":"Dijo que ___ venir a las 3:00.",
     "options":[("a","si"),("b","sí")], "answer":"b"},
    {"id":18,"section":"B. Homófonos y expresiones", "text":"___ no recibo su correo.",
     "options":[("a","Aun"),("b","Aún")], "answer":"b"},

    # C. Tildes diacríticas
    {"id":19,"section":"C. Tildes diacríticas", "text":"___ número de documento, por favor.",
     "options":[("a","Tú"),("b","Tu")], "answer":"b"},
    {"id":20,"section":"C. Tildes diacríticas", "text":"¿___ es el titular de la línea?",
     "options":[("a","Él"),("b","El")], "answer":"a"},
    {"id":21,"section":"C. Tildes diacríticas", "text":"Necesito el ___ reciente.",
     "options":[("a","mas"),("b","más")], "answer":"b"},
    {"id":22,"section":"C. Tildes diacríticas", "text":"¿___ gustaría reprogramar la visita?",
     "options":[("a","Té"),("b","Te")], "answer":"b"},

    # D. Puntuación y mayúsculas
    {"id":23,"section":"D. Puntuación y mayúsculas", "text":"Elige la versión correcta.",
     "options":[("a","buenos días, señora gómez ¿en qué puedo ayudarle?"),
                ("b","Buenos días, señora Gómez. ¿En qué puedo ayudarle?"),
                ("c","Buenos dias, Señora gomez. ¿En qué puedo ayudarle?")], "answer":"b"},
    {"id":24,"section":"D. Puntuación y mayúsculas", "text":"Elige la versión correcta de la dirección.",
     "options":[("a","La dirección es: calle 34 # 45-67 Medellín."),
                ("b","La dirección es: Calle 34 # 45-67, Medellín."),
                ("c","la dirección es calle 34 #45-67, Medellín")], "answer":"b"},
    {"id":25,"section":"D. Puntuación y mayúsculas", "text":"Elige la versión correcta.",
     "options":[("a","Quedo atento a su respuesta, muchas gracias!"),
                ("b","Quedo atento a su respuesta. ¡Muchas gracias!"),
                ("c","Quedo atento a su respuesta ¡muchas gracias!.")], "answer":"b"},
]

def question_block(q):
    return html.Div([
        html.H4(f"{q['id']}. {q['text']}"),
        dcc.RadioItems(
            id={'type':'q', 'index': q['id']},
            options=[{'label': f"{opt[0]}) {opt[1]}", 'value': opt[0]} for opt in q['options']],
            value=None,
            labelStyle={'display':'block', 'marginBottom':'6px'}
        )
    ], style={'padding':'12px','border':'1px solid #eee','borderRadius':'6px','marginBottom':'10px'})

children = [html.H1("Prueba de Ortografía — Contact Center"),
            html.P("Instrucciones: elige la opción correcta en cada pregunta. Tiempo sugerido: 12 minutos.")]

last_section = None
for q in questions:
    if q['section'] != last_section:
        children.append(html.H3(q['section']))
        last_section = q['section']
    children.append(question_block(q))

children += [
    html.Button("Calificar", id="calificar", n_clicks=0, style={'marginTop':'8px'}),
    html.Div(id="resultado", style={'marginTop':'16px'})
]

app.layout = html.Div(children, style={'maxWidth':'880px','margin':'0 auto','fontFamily':'Arial, sans-serif'})

@app.callback(
    Output("resultado", "children"),
    Input("calificar", "n_clicks"),
    State({'type':'q','index': ALL}, 'value')
)
def calificar(n_clicks, respuestas):
    if not n_clicks:
        return ""
    total = len(questions)
    correctas = [q["answer"] for q in questions]
    aciertos = 0
    filas = []
    for q, r in zip(questions, respuestas):
        ok = (r == q["answer"])
        if ok:
            aciertos += 1
        filas.append(html.Tr([
            html.Td(str(q["id"])),
            html.Td(r if r is not None else "—"),
            html.Td(q["answer"]),
            html.Td("✓" if ok else "✗")
        ]))
    nota = round((aciertos / total) * 100)
    if nota >= 90:
        nivel = "Excelente"
    elif nota >= 80:
        nivel = "Aprobado"
    elif nota >= 70:
        nivel = "En seguimiento"
    else:
        nivel = "No aprobado"

    tabla = html.Table([
        html.Thead(html.Tr([html.Th("#"), html.Th("Respuesta"), html.Th("Correcta"), html.Th("Estado")])),
        html.Tbody(filas)
    ], style={'borderCollapse':'collapse','width':'100%'})
    return [
        html.H2(f"Calificación: {nota}/100 — {nivel}"),
        html.P(f"Aciertos: {aciertos} de {total}. (Cada pregunta vale 4 puntos)"),
        tabla,
        html.P("Corte recomendado: 80/100.")
    ]

if __name__ == "__main__":
    app.run(debug=False)


