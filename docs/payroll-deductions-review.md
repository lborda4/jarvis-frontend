# Deducciones de nómina

Los conceptos recibidos están mapeados en el formulario y en el payload del backend. No requieren días ni fechas. Sindicato utiliza porcentaje e importe; sanciones separa valores públicos y privados; libranza y otras deducciones conservan su descripción. Los pagos a terceros, anticipos y reintegros mantienen separado su significado de los devengados.

Salud, pensión, solidaridad y subsistencia usan IDs del catálogo de NextPyme. Se conservan los IDs configurados. Cuando faltan, se resuelven desde el catálogo, sin confundir un código de catálogo con su ID. Los ejemplos numéricos recibidos no se convierten en valores predeterminados.

El total se calcula desde las deducciones registradas. Todos los importes del ejemplo recibido suman **1.070.000**, no 120.000. El ejemplo incluye el ID de subsistencia, pero no su importe (`fondosp_deduction_sub`); no se inventa una deducción por ese ID aislado.

Las pruebas de contrato verifican los campos y el total con el ejemplo completo. Las pruebas de servicio usan dobles del proveedor; no emiten nóminas reales.
