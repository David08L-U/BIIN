# Etapa de compilación (.NET 10 SDK)
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Copiar solo los .csproj primero para aprovechar la caché de capas de Docker
COPY src/Biin.Domain/Biin.Domain.csproj src/Biin.Domain/
COPY src/Biin.Application/Biin.Application.csproj src/Biin.Application/
COPY src/Biin.Infrastructure/Biin.Infrastructure.csproj src/Biin.Infrastructure/
COPY src/Biin.Api/Biin.Api.csproj src/Biin.Api/

RUN dotnet restore src/Biin.Api/Biin.Api.csproj

# Copiar el código fuente y publicar en Release
COPY src/ src/
RUN dotnet publish src/Biin.Api/Biin.Api.csproj -c Release -o /app/publish --no-restore

# Etapa de ejecución (runtime ligero de ASP.NET Core 10)
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

COPY --from=build /app/publish .

# Carpeta para archivos subidos (en Render Free es efímera)
RUN mkdir -p /app/wwwroot/uploads

ENV ASPNETCORE_ENVIRONMENT=Production
EXPOSE 8080

# Render inyecta la variable PORT; si no existe, usa 8080
ENTRYPOINT ["sh", "-c", "ASPNETCORE_URLS=http://+:${PORT:-8080} exec dotnet Biin.Api.dll"]
