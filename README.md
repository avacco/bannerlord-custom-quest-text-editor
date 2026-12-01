# Forja de diálogos

Editor visual de conversaciones para mods de **Mount & Blade II: Bannerlord**. Permite crear y recorrer ramas, importar diálogos de C# y editar textos traducidos en catálogos XML.

## Empezar

1. Descomprime la carpeta y abre `index.html` en una versión reciente de Chrome, Edge o Firefox. El editor funciona sin conexión y sin instalar dependencias. [O pruébalo aquí](https://avacco.github.io/bannerlord-custom-quest-text-editor/)
3. Selecciona **Cargar ejemplo** para abrir *El mirador del valle*, una conversación ficticia creada para la herramienta.
4. Selecciona el saludo y pulsa **Probar diálogo**. Preguntar por el camino vuelve al menú de respuestas. Las otras opciones llevan al cierre.
5. Usa **Nuevo** para crear tu propio proyecto. Añade estados y líneas, y elige su siguiente estado en **Destino** o con los conectores del grafo.

**Probar diálogo** parte del estado seleccionado. La vista previa permite activar condiciones manualmente y muestra como marcadores los valores que se resuelven durante la partida.

**Condiciones del texto** permite alternar las ramas de `TextObject` y de expresiones condicionales de C# que el editor puede resolver. Las casillas empiezan desmarcadas y el cambio solo afecta la vista previa. En el inspector y en **Contenido del mod** puedes seguir editando el texto con sus marcas originales.

Para eliminar un estado, deja sus entradas sin destino o redirígelas, y elimina las líneas que salen del estado. El botón **Eliminar estado** indica qué falta al pasar el puntero o enfocarlo con el teclado. **Añadir línea** funciona también con funciones auxiliares sencillas como `Npc` y `Reply`. Cuando el editor no identifica un punto de inserción seguro en C#, el botón indica el motivo.

## Trabajar con archivos de un mod

1. Pulsa **Abrir carpeta** y selecciona la raíz del mod. Si tienes el proyecto con su código fuente, selecciona la carpeta que contiene el C# y las subcarpetas del módulo.
2. Usa **Archivo activo** para cambiar de fuente e **Idioma de los textos** para cambiar de traducción. **Catálogos XML** también permite buscar y editar claves sin pasar por el grafo.
3. Pulsa **Exportar mod (.zip)** y descomprime la copia. El ZIP reúne las ediciones de todos los C# y XML en sus rutas originales y copia los demás archivos de la selección tal cual.

La búsqueda de fuentes omite carpetas de compilación como `bin` y `obj` para evitar cargar duplicados. Sus archivos se incluyen en el ZIP cuando el navegador los entrega. El ZIP admite hasta 65 534 archivos y algo menos de 4 GiB. Los selectores de carpeta entregan archivos y sus rutas, por lo que las carpetas vacías no se incluyen.

Si tienes el mod instalado con solo el binario, **Catálogos XML** permite editar las traducciones disponibles. Para acceder al grafo de diálogos, abre la carpeta que incluye las fuentes `.cs`.

Para **CompanionStory**, abre la raíz que contiene `YsmayDialogue.cs`, `Scenes` y `Module`. **Archivo activo** permite cambiar entre el primer encuentro, la revancha, el reclutamiento y la primera batalla de Ysmay. **Probar diálogo** puede seguir las ramas que continúan en otra escena y el ZIP guarda cada cambio en su archivo de origen.

También puedes trabajar con archivos sueltos.

| Archivo | Cómo se usa |
| --- | --- |
| **C#** | Selecciona uno o varios archivos con **Abrir archivo**. El importador reconoce registros como `AddPlayerLine`, `AddDialogLine` y construcciones de `DialogFlow`. Usa **Archivo activo** para cambiar de fuente. |
| **XML** | Abre los catálogos de idioma que contienen las claves. Si las líneas apuntan a una clase auxiliar de textos, abre también su archivo C#. Elige **Idioma de los textos** y edita **Texto XML** en el inspector. Las líneas que comparten esa clave muestran el mismo cambio. |
| **JSON** | **Guardar JSON** crea un proyecto que puedes volver a abrir. Si importaste fuentes, el JSON incluye el C# y los catálogos XML junto con las ediciones. La descarga de la carpeta completa está disponible en la sesión abierta con **Abrir carpeta**. Revisa el contenido del JSON antes de compartirlo. |

## Ventanas, misiones y persuasión

**Contenido del mod** aparece al abrir fuentes C# con registros compatibles. Cada apartado indica el archivo y la línea donde se usa el texto. Puedes modificar el literal de C# o la traducción XML cuando la herramienta encuentra su origen. Las ediciones se incluyen en **Guardar JSON** y **Exportar mod (.zip)**. También puedes descargar el archivo C# de un texto concreto.

- **Ventanas** muestra la narración y las cartas registradas con `ShowInquiry`, incluidas las que pasan por funciones auxiliares. La vista previa muestra el cuerpo, el título y los botones que se pueden leer del código.
- **Misiones** reúne los títulos, las descripciones, los objetivos y las entradas de diario de las clases derivadas de `QuestBase` que se encuentran en las fuentes abiertas.
- **Persuasión** muestra el texto de la tarea, sus argumentos, la habilidad, el rasgo, la dificultad y la meta. Puedes abrirla desde el apartado o desde una línea que activa un inicio reconocido en **Probar diálogo**. La vista previa permite elegir manualmente el resultado de cada intento. El juego calcula sus propias probabilidades según el personaje y la partida.

## Vincular traducciones

1. Selecciona una línea de diálogo o un texto de **Contenido del mod** y pulsa **Vincular localización**.
2. Elige un catálogo e introduce la clave. Si ya existe en ese catálogo, puedes reutilizarla. Si falta, escribe el texto de la entrada. Para traducir una misma línea a otro idioma, usa la misma clave en el catálogo de ese idioma.
3. Para incorporar un XML externo, usa **Cargar catálogo XML…**. Para empezar desde cero, elige **Crear catálogo XML…** e indica el nombre del idioma tal como aparece en Bannerlord. Revisa la ruta relativa al mod. El editor prepara el catálogo y su registro `language_data.xml` dentro de `ModuleData/Languages`.

El vínculo usa la clave de localización de Bannerlord y conserva el texto de C# como respaldo. Si el código ya tiene una clave fija que el editor puede leer, puedes añadir su entrada XML. El editor necesita localizar un literal o una clave estática para ofrecer el vínculo.

En **Catálogos XML**, busca una clave y pulsa **Eliminar entrada** para quitarla del catálogo seleccionado. **XML completo** permite editar el archivo directamente. Pulsa **Aplicar XML** para validar e incorporar el borrador. Puedes cambiar de pestaña o cerrar el panel y volver al borrador durante la sesión.

**Exportar mod (.zip)** incluye los catálogos nuevos y los registros de idioma junto con los C# editados. **Guardar JSON** conserva esos archivos en el proyecto. Si abres archivos sueltos, **Exportar XML** permite descargar cada catálogo y `language_data.xml` por separado. Coloca cada archivo en la ruta indicada.

## Exportar

- **Exportar C#** descarga una copia del archivo activo. En un proyecto creado desde cero, genera un método `AddDialogs` para integrar en un mod de Bannerlord. Configura los tokens de entrada y salida según la conversación a la que quieras conectarlo.
- **Exportar XML** descarga una copia del catálogo elegido con las ediciones de entradas y los cambios aplicados en **XML completo**.

La importación de C# es estática. Reconoce registros directos, flujos `DialogFlow`, las propiedades de texto de la oferta directa de `IssueBase` y llamadas a funciones auxiliares sencillas que delegan el registro. Las funciones auxiliares pueden estar definidas en otro archivo de la misma clase parcial si se abren juntos. En sus llamadas puedes editar el texto literal y cambiar el destino cuando la función lo recibe como argumento directo. También busca las fuentes auxiliares de localización. Los diálogos que dependan de cálculos en tiempo de ejecución pueden aparecer como plantillas, referencias o avisos. Revisa la exportación en el proyecto del mod antes de compilarlo. Los cambios de C# se aplican al juego al recompilar el mod con sus fuentes.

## Un par de palabras humanas

Esta herramienta fue pensada para hacer más fácil mi tarea de visualizar los diálogos y traducirlos ya que es un incordio tener que andar ubicando los strings, viendo donde encajan, bajo qué contexto, qué viene antes y qué viene después. Pero cada quien hace sus mods a su pinta y esta herramienta probablemente no sea util para otro caso que no sea el mío. Ya lo probé descompilando un par de mods y pasando sus archivos por la herramienta y los resultados fueron... *regulares*.

Props pa' tí si te sirve.

## Licencia

El código de la herramienta y su ejemplo se distribuyen bajo la [licencia MIT](LICENSE). Los archivos que abras en el editor conservan sus propias licencias.

En corto y en cristiano, haz lo que te dé la gana con él. No voy a fingir autoría sobre código que no escribo.
