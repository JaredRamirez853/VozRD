# Cómo trabajamos

1. Nadie sube cambios directo a `main`.
2. Una rama por tarea: `VOZ-30-formulario-reporte`.
3. Los commits empiezan con la clave de la tarea: `VOZ-30: agrega captura de GPS`.
4. Cada cambio entra por un pull request que revisa una persona de otro módulo, el mismo día.
5. Nunca se suben contraseñas, llaves ni archivos `.env`.
6. Las tareas que no están en Jira usan su clave del Excel (PO-1, SM-1, PNL-1, UX-1, QA-1...).

## Flujo

    git switch main
    git pull
    git switch -c VOZ-30-formulario-reporte
    git add .
    git commit -m "VOZ-30: agrega captura de GPS"
    git push -u origin VOZ-30-formulario-reporte

Luego abre el pull request en GitHub y escribe `Closes #NUMERO` con el número del issue.

## Si hay conflicto

    git switch main
    git pull
    git switch VOZ-30-formulario-reporte
    git merge main

Se resuelven los archivos marcados, se hace commit y se actualiza el pull request. Si no sabes cómo, pide ayuda en el grupo antes de borrar nada.

## Terminado significa

Cumple los criterios de aceptación, está unido a `main`, QA lo probó y el Product Owner lo aceptó.

## Congelamiento

El jueves 10 de diciembre a las 6:00 p. m. se congela el código. Después de esa hora solo entran correcciones de errores.
