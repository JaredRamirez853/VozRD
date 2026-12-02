# Cómo trabajamos

1. Nadie sube cambios directo a `main`.
2. Una rama por tarea: `VOZ-30-formulario-reporte`.
3. Los commits empiezan con la clave: `VOZ-30: agrega captura de GPS`.
4. Cada cambio entra por un pull request que revisa otro integrante el mismo día.
5. Nunca se suben contraseñas ni archivos `.env`.

## Flujo

    git switch main
    git pull
    git switch -c VOZ-30-formulario-reporte
    git add .
    git commit -m "VOZ-30: agrega captura de GPS"
    git push -u origin VOZ-30-formulario-reporte

Luego abre el pull request en GitHub y escribe `Closes #NUMERO` con el número del issue.

## Terminado significa

Cumple los criterios de aceptación, está unido a `main`, QA lo probó y el Product Owner lo aceptó.
