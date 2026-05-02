FROM mcr.microsoft.com/presidio-analyzer:latest

# Install spaCy models
RUN python -m spacy download en_core_web_lg && \
    python -m spacy download es_core_news_lg && \
    python -m spacy download pt_core_news_lg && \
    python -m spacy download it_core_news_lg && \
    python -m spacy download fr_core_news_lg && \
    python -m spacy download de_core_news_lg && \
    python -m spacy download nl_core_news_lg

# Define the working directory (Presidio default)
WORKDIR /app

# Ensure the configuration folder exists
RUN mkdir -p /app/conf

# Create the configuration file using a safer format
RUN echo "nlp_engine_name: spacy" > /app/conf/languages.yaml && \
    echo "models:" >> /app/conf/languages.yaml && \
    echo "  - lang_code: en" >> /app/conf/languages.yaml && \
    echo "    model_name: en_core_web_lg" >> /app/conf/languages.yaml && \
    echo "  - lang_code: es" >> /app/conf/languages.yaml && \
    echo "    model_name: es_core_news_lg" >> /app/conf/languages.yaml && \
    echo "  - lang_code: pt" >> /app/conf/languages.yaml && \
    echo "    model_name: pt_core_news_lg" >> /app/conf/languages.yaml && \
    echo "  - lang_code: it" >> /app/conf/languages.yaml && \
    echo "    model_name: it_core_news_lg" >> /app/conf/languages.yaml && \
    echo "  - lang_code: fr" >> /app/conf/languages.yaml && \
    echo "    model_name: fr_core_news_lg" >> /app/conf/languages.yaml && \
    echo "  - lang_code: de" >> /app/conf/languages.yaml && \
    echo "    model_name: de_core_news_lg" >> /app/conf/languages.yaml && \
    echo "  - lang_code: nl" >> /app/conf/languages.yaml && \
    echo "    model_name: nl_core_news_lg" >> /app/conf/languages.yaml

# Point to the file we just created
ENV NLP_CONF_FILE=/app/conf/languages.yaml

EXPOSE 3000
CMD ["python", "app.py"]
