# «Traer de un Excel», en la pantalla «Mantenimientos»

**Aprobado por el orquestador por delegación del fundador** el 2026-12-27 — SCRUM-2198 comentario 25140.

El 9, el 118 y del 192 al 195 los firmó el mismo día en SCRUM-2198 comentario 25145. Lo propuesto después va en su propia ficha.

Se pinta en `public/dashboard/js/traerInstalaciones.js`, y el botón que lo abre en `public/dashboard/js/mantenimientosView.js`. Solo la ve
el administrador, y solo con el interruptor de mantenimientos encendido en su empresa. Hoy está apagado.

Lo que va entre llaves lo pone la pantalla. Los motivos comunes a los otros importadores (fila vacía, repetida, de totales), los errores del
archivo y «¿Se ven raros los acentos? Probar de otra forma» son los suyos, ya firmados, y no están aquí.

## 1 · El botón, en «Instalaciones» y en «Lo que vence» cuando está vacío

1.

> Traer de un Excel

## 2 · El título y los cuatro pasos

2.

> Traer instalaciones de un Excel

3.

> Archivo

4.

> Columnas

5.

> Revisar

6.

> Listo

## 3 · Paso 1 · El archivo

7.

> Elegir archivo

8.

> o arrástralo hasta aquí

9.

> Excel (.xlsx), CSV, .ods o Word (.docx). Hasta 2.500 filas.

10.

> Vale el Excel que ya tienes: da igual el orden de las columnas. Antes de crear nada verás qué hemos entendido.

11.

> Lo que tiene que traer

12.

> El cliente de cada instalación, por su nombre o su NIF. Tiene que estar ya en YaQu.

13.

> Para saber cuándo le toca: la fecha de la última revisión o de la próxima, y cada cuántos meses se hace.

14.

> Si los tienes: dirección, contrato, marca, modelo, número de serie y detectores. Vale una fila por instalación o una por detector.

15.

> ¿Te faltan clientes?

16.

> Traer clientes de un Excel

17.

> Leyendo el archivo…

18.

> El archivo pesa demasiado. Quítale las fotos y las hojas que no hagan falta, o pártelo en varios.

## 4 · Paso 2 · Qué es cada columna, y las preguntas

19.

> ¿Qué es cada columna?

20.

> Cambia la que no esté bien. Lo que dejes fuera no se trae.

21.

> Qué es

22.

> Qué es la columna «{titulo}»

23.

> Columna {letra}

24.

> Sin título

25.

> No la hemos reconocido.

26.

> Está vacía

27.

> «{rol}» está puesto en dos columnas. Deja solo una.

28.

> Di qué columna es el cliente o su NIF. Sin eso no sabemos de quién es cada instalación.

29.

> Los títulos están en

30.

> Fila {n}

31.

> No hay títulos

32.

> Contesta esta pregunta para seguir.

33.

> ¿De quién es el nombre de la columna «{titulo}»?

34.

> ¿Qué fecha es la de la columna «{titulo}»?

35.

> Por ejemplo: {muestras}

36.

> Del cliente

37.

> De la alarma

38.

> La última revisión hecha

39.

> La próxima que toca

40.

> No traerla

41.

> ¿Cada cuánto se revisan?

42.

> Tu Excel no lo dice. Lo pondremos en todas.

43.

> Cada cuánto

44.

> Cada mes

45.

> Cada {n} meses

46.

> Trimestral

47.

> Anual

48.

> Sin revisión de momento

49.

> Ver qué se va a crear

50.

> Comprobando las filas…

51.

> Elegir otro archivo

## 5 · Paso 3 · Lo que se va a crear

52.

> Se va a crear 1 instalación

53.

> Se van a crear {n} instalaciones

54.

> No se va a crear ninguna instalación

55.

> Con {detectores} y {revisiones}.

56.

> 1 detector

57.

> {n} detectores

58.

> 1 revisión

59.

> {n} revisiones

60.

> No se avisa a nadie. Al terminar podrás deshacerlo.

61.

> Crear 1 instalación

62.

> Crear {n} instalaciones

63.

> Creando…

64.

> Cambiar las columnas

## 6 · Paso 3 · Faltan las listas

65.

> Falta tu lista de revisión: {listas}

66.

> Faltan tus listas de revisión: {listas}

67.

> Cada revisión usa una lista de puntos. Haz tu copia de las de serie y luego la cambias a tu gusto.

68.

> la anual

69.

> la trimestral

70.

> {a} y {b}

71.

> Hacer mi copia y seguir

72.

> Antes, haz tu copia de las listas.

73.

> No se ha podido hacer la copia. Vuelve a intentarlo.

## 7 · Paso 3 · Clientes que no están en YaQu

74.

> 1 cliente no está en YaQu

75.

> {n} clientes no están en YaQu

76.

> Por eso 1 fila no entra. Tráelo o apúntalo a mano, y comprobamos el archivo otra vez.

77.

> Por eso {n} filas no entran. Tráelos o apúntalos a mano, y comprobamos el archivo otra vez.

78.

> Ver los {n}

79.

> Comprobar otra vez

80.

> fila {n}

81.

> filas {filas}

82.

> {filas} y {n} más

## 8 · Paso 3 · Filas que no dicen cada cuánto

83.

> 1 fila no dice cada cuánto se revisa

84.

> {n} filas no dicen cada cuánto se revisan

85.

> Entran sin revisión. Si todas van igual, dilo aquí y se la ponemos.

## 9 · Paso 3 · Fila a fila y sus filtros

86.

> Fila a fila

87.

> 1 entra

88.

> {n} entran

89.

> 1 entra con algo que mirar

90.

> {n} entran con algo que mirar

91.

> 1 no entra

92.

> {n} no entran

93.

> 1 se salta

94.

> {n} se saltan

95.

> Buscar

96.

> Instalación, cliente o fila

97.

> Qué pasa

98.

> Quitar filtros

99.

> Ninguna fila con estos filtros

100.

> Ver más

101.

> Se ven {n} de {total}

102.

> Fila

103.

> Instalación y cliente

104.

> Qué se crea

105.

> Qué pasa

106.

> Se suma a la instalación de la fila {n}

107.

> {cada}, la próxima el {fecha}

108.

> No entra

109.

> Se salta

## 10 · Paso 4 · Resultado y deshacer

110.

> Se ha creado 1 instalación

111.

> Se han creado {n} instalaciones

112.

> No se ha creado ninguna instalación

113.

> Lo que toca revisar ya sale en «Lo que vence».

114.

> 1 fila se ha quedado fuera

115.

> {n} filas se han quedado fuera

116.

> Ver las instalaciones

117.

> Deshacer esta importación

118.

> Si algo no está como esperabas, puedes quitar lo que has creado. También otro día, en «Importaciones anteriores».

119.

> Mirando qué se puede quitar…

120.

> Se quita 1 instalación, con {detectores} y {revisiones}.

121.

> Se quitan {n} instalaciones, con {detectores} y {revisiones}.

122.

> 1 se queda, porque alguien la ha usado o cambiado:

123.

> {n} se quedan, porque alguien las ha usado o cambiado:

124.

> No se puede quitar ninguna: ya se han usado o cambiado todas.

125.

> Lo que se quita no se puede recuperar. Para tenerlo otra vez, vuelve a traer el Excel.

126.

> Quitar 1 instalación

127.

> Quitar {n} instalaciones

128.

> Quitando…

129.

> Dejarlo como está

130.

> Se ha quitado 1 instalación.

131.

> Se han quitado {n} instalaciones.

132.

> De esta importación ya no queda nada que quitar.

133.

> Traer otro Excel

## 11 · Errores

134.

> No se han podido comprobar las filas. Vuelve a intentarlo.

135.

> No sabemos si se han creado. Pulsa «Comprobar otra vez»: las que ya estén no se crean de nuevo.

136.

> No se ha podido mirar qué se quita. Vuelve a intentarlo.

137.

> No sabemos si se han quitado. Pulsa otra vez «Deshacer esta importación» y verás lo que queda.

## 12 · Paso 2 · Lo que puede ser una columna

138.

> Dejar fuera

139.

> Cliente

140.

> NIF/CIF del cliente

141.

> Fecha de la última revisión

142.

> Fecha de la próxima revisión

143.

> Cada cuánto se revisa

144.

> Nombre de la instalación

145.

> Sitio o local

146.

> Dirección

147.

> Código postal

148.

> Población

149.

> Detectores

150.

> Número de contrato

151.

> Referencia o número de abonado

152.

> Marca

153.

> Modelo

154.

> Número de serie

155.

> Fecha de instalación

## 13 · Paso 3 · Por qué no entra una fila, o se salta

156.

> No dice de qué cliente es

157.

> El cliente no está en YaQu

158.

> Hay más de un cliente que encaja: pon su NIF en el Excel

159.

> Ya está en YaQu

160.

> Su referencia ya la tiene otro cliente

161.

> Se repite en el Excel con otro número de serie: no sabemos si es otra

162.

> Un texto pasa de 200 letras

## 14 · Paso 3 · La fila entra, pero hay algo que mirar

Detrás, con dos puntos, va lo que ponía el Excel.

163.

> Fecha que no se entiende

164.

> Fecha que puede ser día/mes o mes/día

165.

> La última revisión es de un día que aún no ha llegado

166.

> Sin revisión: la próxima es anterior a la última

167.

> Sin revisión: no trae fecha

168.

> Sin revisión: no dice cada cuánto

169.

> Sin revisión: no se entiende cada cuánto

170.

> Sin revisión: puede ser cada tantos meses o tantas veces al año

171.

> Sin revisión: no tienes una lista para esos meses

172.

> NIF/CIF no válido

173.

> El NIF es de un cliente que en YaQu se llama de otra forma

174.

> Encontrado por el nombre: en YaQu no tiene NIF

175.

> Hay más de un sitio que encaja: entra sin sitio

176.

> Dice cuántos detectores hay, no cuáles: no se crean

177.

> Más de 100 detectores iguales: no se crean

178.

> Un detector pasa de 200 letras: no se crea

179.

> Otra fila de esta instalación dice otra cosa: vale la primera

180.

> Otra fila de esta instalación trae otras fechas: valen las primeras

## 15 · Paso 3 · La fila entra, y se cuenta qué se ha hecho

181.

> Detectores numerados uno a uno

182.

> Sin nombre en el Excel: le ponemos este

183.

> Ese sitio no está en la ficha del cliente: guardamos la dirección

184.

> Se parece a una que ya tienes

## 16 · Paso 4 · Por qué una instalación no se quita al deshacer

Detrás del nombre de la instalación.

185.

> tiene trabajos

186.

> tiene partes

187.

> tiene albaranes

188.

> le habéis añadido detectores

189.

> le habéis añadido una revisión

190.

> la habéis cambiado

191.

> está en otra instalación

## Importaciones anteriores y topes del servidor

192.

> Importaciones anteriores

193.

> El archivo tiene más de {max} filas. Pártelo en varios, sin separar los detectores de una misma alarma.

194.

> El archivo trae más de {max} detectores. Pártelo en varios, sin separar los de una misma alarma.

195.

> Ha tardado demasiado y no se ha guardado nada. Vuelve a intentarlo.
